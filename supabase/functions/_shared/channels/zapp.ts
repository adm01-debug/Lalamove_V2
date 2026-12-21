/**
 * Etapa 69 do plano Google Maps (decisão D2): canal Zapp Web.
 *
 * O Zapp é o provedor de WhatsApp Web da Promo Brindes. A interface é
 * deliberadamente igual à do Evolution em `send-notification` — mesma assinatura
 * `sendText(number, text)` devolvendo `{success, error?}` — para que o despacho
 * troque de canal sem ramificar a lógica de alerta.
 *
 * Sem `ZAPP_API_URL`/`ZAPP_API_KEY` o canal é **ausente** (retorna `null` no
 * factory), nunca um canal quebrado: quem chama cai no Evolution, que é o
 * caminho que já funciona em produção hoje.
 */

import { isWhatsAppGroupJid } from "../phone.ts";
import { CircuitoIntegracao, statusDeQueda } from "../resilienciaIntegracao.ts";

/**
 * Etapa 14: código de erro do provedor -> ação no Lalamove.
 * `fallback` = tentar SMS na hora, `retry` = nova tentativa, `give_up` =
 * falha definitiva, `alert` = avisar a operação (o destinatário precisa de
 * outro meio).
 */
export type ErrorAction = "fallback" | "retry" | "give_up" | "alert";

export const ERROR_CODE_ACTIONS: Record<string, ErrorAction> = {
  invalid_number: "fallback",
  recipient_blocked: "fallback",
  recipient_opted_out: "fallback",
  instance_unavailable: "fallback",
  unauthorized: "give_up",
  forbidden_connection: "give_up",
  media_invalid: "alert",
  expired: "give_up",
  rate_limited: "retry",
  receipt_unconfirmed: "alert",
  provider_rejected: "give_up",
};

/** Código desconhecido nunca é silencioso: a operação é avisada. */
export function actionForErrorCode(code: string | null | undefined): ErrorAction | null {
  if (!code) return null;
  return ERROR_CODE_ACTIONS[code.toLowerCase()] ?? "alert";
}

/**
 * Etapa 86: metadados de correlação da etapa 89. `clientMessageId` é a chave de
 * idempotência que o ledger usa; `correlation` liga a mensagem ao evento de
 * origem; `expiresAt` impede entrega de alerta já vencido (o Zapp recusa).
 */
/**
 * Teto do campo `media.url` no contrato da porta (`external-send-message`).
 * Imagem acima disso é recusada: a porta não aceita base64.
 */
const PORT_MEDIA_URL_MAX = 2048;

export interface SendOptions {
  clientMessageId?: string;
  correlation?: string;
  expiresAt?: string | Date;
  /** Minutos até o Zapp desistir da entrega, quando `expiresAt` não é dado. */
  ttlMinutes?: number;
  /**
   * Chave de grupo cadastrada no Zapp (`group_keys`). É por ela que a mensagem
   * para o grupo de trabalho sai da porta única: o JID cru é recusado (o
   * endereço do grupo é do Zapp, como o telefone do colaborador é do DP).
   */
  groupKey?: string;
  /**
   * Endereço de colaborador aceito pela porta: e-mail do espelho do DP
   * (`external_collaborators`, alimentado por `colaborador.*`). É o único
   * endereço de pessoa física que a porta conhece — quem resolve o número é o
   * Zapp. Sem ele, telefone cru é RECUSADO (item 5 do REPROVADO da #1088).
   */
  collaboratorEmail?: string;
  /**
   * Telefone E.164 quando não há e-mail: o contrato aceita `recipients[].phone`,
   * mas o caminho normal é o e-mail (a porta aplica as regras do DP por ele).
   */
  collaboratorPhone?: string;
}

/**
 * Etapa 42: ponto no mapa (coleta/entrega) enviado como localização. `lat` e
 * `lng` sao obrigatorios e o YAML limita lat a -90..90 e lng a -180..180.
 */
export interface ZappLocation {
  lat: number;
  lng: number;
  name?: string;
  address?: string;
}

/** Etapa 43: cartao de contato do responsavel pela coleta. */
export interface ZappContact {
  name: string;
  phone: string;
  company?: string;
}

/** Etapa 44: opcao numerada do `send-choice`; o `id` e a chave do mapa opcao->id. */
export interface ZappChoice {
  id: string;
  digit: string;
  label: string;
}

/** Etapa 50: estado atual de uma mensagem no Zapp (reconciliacao de callback). */
export interface ZappMessageState {
  messageId: string;
  status: string;
  code?: string;
  occurredAt?: string;
  sequence?: number;
}

/** Etapa 50: saude da conexao de logistica no Zapp. */
export interface ZappHealth {
  connection: "connected" | "connecting" | "disconnected" | "paused";
  pending: number;
  provider?: string;
}

/** Resultado de leitura (`getMessage`/`health`): o erro usa o mesmo contrato de envio. */
export interface ZappReadResult<T> extends TextChannelResult {
  data?: T;
}

export interface TextChannelResult {
  success: boolean;
  error?: string;
  /** Etapa 86: `message_id` devolvido pelo Zapp — chave do ledger (etapa 74). */
  providerMessageId?: string;
  /** Etapa 14: código normalizado do erro do provedor. */
  errorCode?: string;
  /** Etapa 14: ação recomendada para o erro acima. */
  action?: ErrorAction;
  /** Status HTTP, para o chamador distinguir 4xx de 5xx sem parsear texto. */
  httpStatus?: number;
}

export interface TextChannel {
  /** Identifica o provedor nos logs e em `alerts_sent.channel`. */
  readonly name: string;
  sendText(number: string, text: string, options?: SendOptions): Promise<TextChannelResult>;
  /**
   * Etapa 68: imagem do trajeto junto com o alerta. Opcional — canal que não
   * implementa faz o despacho cair no `sendText`. `dataUrl` é o PNG em base64
   * que o `geo-gateway` devolve (`data:image/png;base64,...`).
   */
  sendMedia?(
    number: string,
    dataUrl: string,
    caption?: string,
    options?: SendOptions,
  ): Promise<TextChannelResult>;
  /**
   * Mensagem em grupo de trabalho. `groupId` é o JID do WhatsApp
   * (`<numeros>@g.us`), não um telefone: normalizar para dígitos destruiria o
   * sufixo e o Zapp mandaria para um número inexistente.
   */
  sendGroup?(
    groupId: string,
    text: string,
    options?: SendOptions,
  ): Promise<TextChannelResult>;
  /**
   * Etapa 42: ponto no mapa (coleta/entrega). A localizacao abre no Maps/Waze
   * do aparelho, entao ela nao vira texto com coordenadas.
   */
  sendLocation?(
    number: string,
    location: ZappLocation,
    options?: SendOptions,
  ): Promise<TextChannelResult>;
  /** Etapa 43: cartao de contato do responsavel pela coleta. */
  sendContact?(
    number: string,
    contact: ZappContact,
    options?: SendOptions,
  ): Promise<TextChannelResult>;
  /**
   * Etapa 44: pergunta com opcoes numeradas (e botoes quando a conexao suporta).
   * `choices` e o mapa opcao -> id/digito que o chamador guarda no metadata da
   * mensagem para interpretar a resposta (etapa 63).
   */
  sendChoice?(
    number: string,
    text: string,
    choices: ZappChoice[],
    options?: SendOptions,
  ): Promise<TextChannelResult>;
  /** Etapa 50: estado atual de uma mensagem (reconciliacao quando o callback se perde). */
  getMessage?(messageId: string): Promise<ZappReadResult<ZappMessageState>>;
  /** Etapa 50: saude da conexao de logistica e fila pendente do cliente. */
  health?(): Promise<ZappReadResult<ZappHealth>>;
}

export interface ZappConfig {
  apiUrl: string;
  apiKey: string;
  /** Instância/ número remetente, quando o Zapp exigir. */
  instance?: string;
  /** Injetado nos testes; default `fetch` global. */
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  /**
   * Porta única do ecossistema Promo: edge `external-send-message` do Zapp Web.
   * Quando configurada, TODO texto sai por ela (`project`, idempotência por
   * `request_id` e auditoria de envio no Zapp).
   *
   * Não há reserva em `/messages/send-text`: cair no transporte direto quando a
   * porta falha era caminho alternativo (REPROVADO da #1088, item 2) — dobra o
   * envio, escapa da idempotência e esconde que a porta está fora. Sem o
   * transporte direto, mensagem para telefone é recusada aqui (o endereço do
   * colaborador é do Zapp) e só a porta entrega.
   */
  externalSend?: {
    url: string;
    secret: string;
    /** Slug do consumidor na lista do Zapp; o Lalamove é `lalamove`. */
    project?: string;
    /** Público da porta para mensagem a colaborador. */
    audience?: "collaborator" | "driver";
  };
}

/**
 * Etapa 18: versão do contrato no header `X-Api-Version`, inteiro em texto.
 * Ausente equivale a `1`; mudança incompatível só entra em versão nova, nunca no
 * mesmo número (o número é o que `info.version` do YAML publica).
 */
export const API_VERSION = "1";

const DEFAULT_TIMEOUT_MS = 15_000;

/** TTL padrão de entrega: alerta de pedido não serve depois de 30 min. */
const DEFAULT_TTL_MINUTES = 30;



/**
 * Normaliza para dígitos, como o Evolution faz hoje. O número de destino do Zapp
 * é o mesmo do WhatsApp, então reusar a regra evita divergência entre canais.
 *
 * JID de grupo é a exceção: tirar os não-dígitos transformaria `1203...@g.us`
 * num telefone inexistente e a mensagem do grupo de trabalho iria para o vazio.
 */
export function normalizeZappNumber(number: string): string {
  if (isWhatsAppGroupJid(number)) return number.trim().toLowerCase();
  return (number ?? "").replace(/\D/g, "");
}

/**
 * Grupo de WhatsApp é identificado pelo JID `<digitos>@g.us`, não por telefone.
 * Aceita o JID completo ou só os dígitos (o operador costuma colar o id sem o
 * sufixo). Qualquer `@` que não seja `@g.us` é recusado: mandar um `@s.whatsapp.net`
 * aqui viraria conversa de grupo inexistente.
 */
export function normalizeZappGroupId(groupId: string): string | null {
  const raw = (groupId ?? "").trim();
  if (!raw) return null;
  const digits = raw.includes("@") ? raw.slice(0, raw.indexOf("@")) : raw;
  const compact = digits.replace(/\D/g, "");
  // Mesmo limite do contrato (`integration-messages`, GROUP_JID): id curto demais
  // é digitação faltando dígito, id longo demais não é grupo do WhatsApp.
  if (compact.length < 10 || compact.length > 25) return null;
  return `${compact}@g.us`;
}

/**
 * Destino aceito pelo Zapp: telefone vira dígitos (mesma regra do Evolution) e
 * JID de grupo `<digitos>@g.us` passa intacto. Sem essa distinção a mensagem
 * para o grupo de trabalho era enviada a um número inexistente, porque
 * `normalizeZappNumber` removia o `@g.us`.
 */
export function normalizeZappDestination(number: string): string {
  const value = (number ?? "").trim();
  if (isWhatsAppGroupJid(value)) return value;
  return value.replace(/\D/g, "");
}

/**
 * Etapa 86: monta os metadados de correlação do corpo da requisição. Devolve
 * um objeto vazio quando nenhum campo foi informado, para o payload de canais
 * que não usam ledger continuar idêntico ao de antes.
 */
export function correlationFields(
  options: SendOptions | undefined,
  now: () => Date = () => new Date(),
): Record<string, string> {
  if (!options) return {};
  const fields: Record<string, string> = {};
  if (options.clientMessageId) fields.client_message_id = options.clientMessageId;
  if (options.correlation) fields.correlation = options.correlation;

  let expiresAt: string | null = null;
  if (options.expiresAt) {
    expiresAt = options.expiresAt instanceof Date
      ? options.expiresAt.toISOString()
      : options.expiresAt;
  } else {
    // Sem prazo explícito vale o TTL padrão: alerta de pedido entregue meia
    // hora depois confunde o motorista mais do que ajuda.
    const ttl = options.ttlMinutes ?? DEFAULT_TTL_MINUTES;
    expiresAt = new Date(now().getTime() + ttl * 60_000).toISOString();
  }
  fields.expires_at = expiresAt;
  return fields;
}

/**
 * Etapa 86: o Zapp responde `202 { message_id }` quando aceita a mensagem. Sem
 * esse id não há como casar o callback (etapa 96) com a linha do ledger, então
 * 2xx sem id é tratado como aceito-sem-rastreio (não é falha de envio).
 */
export function parseZappAccepted(body: string): { messageId: string | null } {
  if (!body) return { messageId: null };
  try {
    const parsed = JSON.parse(body) as Record<string, unknown>;
    const candidates = [parsed.message_id, parsed.messageId, parsed.id];
    for (const value of candidates) {
      if (typeof value === "string" && value.trim()) return { messageId: value.trim() };
      if (typeof value === "number" && Number.isFinite(value)) return { messageId: String(value) };
    }
    return { messageId: null };
  } catch {
    return { messageId: null };
  }
}

/**
 * Etapa 14/86: traduz a resposta de erro do Zapp para o código canônico. O
 * corpo do erro manda quando traz `error.code`; senão o status HTTP decide.
 * Isso importa porque 404 (número sem WhatsApp) pede fallback imediato para
 * SMS, enquanto 401 pede desistir — confundir os dois ou manda SMS à toa ou
 * deixa o motorista sem a mensagem.
 */
export function errorCodeFromResponse(status: number, body: string): string {
  if (body) {
    try {
      const parsed = JSON.parse(body) as Record<string, unknown>;
      const err = parsed.error;
      if (err && typeof err === "object") {
        const code = (err as Record<string, unknown>).code;
        if (typeof code === "string" && code.trim()) return code.trim().toLowerCase();
      }
      if (typeof err === "string" && err.trim()) {
        const lowered = err.trim().toLowerCase();
        if (lowered in ERROR_CODE_ACTIONS) return lowered;
      }
      const code = parsed.code;
      if (typeof code === "string" && code.trim()) return code.trim().toLowerCase();
    } catch {
      // corpo não-JSON: decide pelo status
    }
  }

  switch (status) {
    case 401:
      return "unauthorized";
    case 403:
      return "forbidden_connection";
    case 404:
      return "invalid_number";
    case 408:
      return "rate_limited";
    case 410:
      return "expired";
    case 422:
      return "provider_rejected";
    case 429:
      return "rate_limited";
    default:
      return status >= 500 ? "instance_unavailable" : "provider_rejected";
  }
}

function failureResult(
  status: number,
  statusText: string,
  detail: string,
): TextChannelResult {
  const errorCode = errorCodeFromResponse(status, detail);
  const action = actionForErrorCode(errorCode) ?? "alert";
  return {
    success: false,
    httpStatus: status,
    errorCode,
    action,
    error:
      `Zapp API error: ${status} ${statusText}${detail ? ` - ${detail.slice(0, 200)}` : ""}`.trim(),
  };
}

function networkFailure(error: unknown, timeoutMs: number): TextChannelResult {
  const message = error instanceof Error ? error.message : String(error);
  const timedOut = message === "The signal has been aborted" || message.includes("abort");
  return {
    success: false,
    errorCode: "instance_unavailable",
    action: actionForErrorCode("instance_unavailable") ?? "fallback",
    error: timedOut ? `Zapp API timeout após ${timeoutMs} ms` : message,
  };
}

// Item 191: disjuntor do Zapp. 5 falhas seguidas de indisponibilidade (5xx,
// 429, rede/timeout) abrem o circuito por 30s: o proximo envio nem tenta o
// provedor caido e devolve `instance_unavailable` (acao `fallback`).
const circuitoZapp = new CircuitoIntegracao({ nome: "zapp", limiteFalhas: 5, cooldownMs: 30_000 });

/** So para testes: zera o disjuntor compartilhado entre cenarios. */
export function resetCircuitoZappParaTestes(): void {
  circuitoZapp.reset();
}

function circuitoAberto(): TextChannelResult | null {
  const decisao = circuitoZapp.decisao();
  if (decisao.permitido) return null;
  const segundos = Math.ceil(decisao.esperaMs / 1000);
  return {
    success: false,
    error: `Zapp temporariamente indisponivel (circuito aberto por ${segundos}s)`,
    errorCode: "instance_unavailable",
    action: "fallback",
  };
}

function coordenadasValidas(location: ZappLocation): boolean {
  const { lat, lng } = location;
  return typeof lat === "number" && Number.isFinite(lat) && lat >= -90 && lat <= 90 &&
    typeof lng === "number" && Number.isFinite(lng) && lng >= -180 && lng <= 180;
}

function contatoValido(contact: ZappContact): boolean {
  return typeof contact.name === "string" && contact.name.trim().length > 0 &&
    typeof contact.phone === "string" && contact.phone.trim().length > 0;
}

/**
 * Etapa 44: o YAML exige 2..10 opcoes, `digit` de 1-2 algarismos e `id`/`label`
 * preenchidos. Digito ou id repetido quebraria o mapa opcao->id (o primeiro
 * casaria por engano), entao e recusado aqui antes de virar mensagem.
 */
function escolhasValidas(choices: ZappChoice[]): boolean {
  if (!Array.isArray(choices) || choices.length < 2 || choices.length > 10) return false;
  const digitos = new Set<string>();
  const ids = new Set<string>();
  for (const choice of choices) {
    if (!choice || typeof choice !== "object") return false;
    if (typeof choice.id !== "string" || !choice.id.trim()) return false;
    if (typeof choice.label !== "string" || !choice.label.trim()) return false;
    if (typeof choice.digit !== "string" || !/^[0-9]{1,2}$/u.test(choice.digit)) return false;
    if (digitos.has(choice.digit) || ids.has(choice.id.trim())) return false;
    digitos.add(choice.digit);
    ids.add(choice.id.trim());
  }
  return true;
}

function payloadInvalido(error: string): TextChannelResult {
  return { success: false, error, errorCode: "invalid_payload", action: "give_up" };
}

/**
 * A porta unica (`external-send-message`) transporta texto e midia por URL;
 * localizacao, contato, escolha e leitura nao fazem parte dela. Com a porta
 * configurada nao existe caminho direto (mesma regra do `sendMedia`), entao a
 * recusa e explicita para o chamador cair no texto numerado.
 */
function portaSemTipo(tipo: string): TextChannelResult {
  return {
    success: false,
    error: `Porta unica do Zapp nao transporta ${tipo}: use o transporte direto`,
    errorCode: "unsupported_by_port",
    action: "alert",
  };
}

export function createZappChannel(config: ZappConfig): TextChannel {
  const doFetch = config.fetchImpl ?? fetch;
  const timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const base = config.apiUrl.replace(/\/+$/, "");

  async function post(
    path: string,
    payload: Record<string, unknown>,
  ): Promise<TextChannelResult> {
    const bloqueio = circuitoAberto();
    if (bloqueio) return bloqueio;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await doFetch(`${base}${path}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          // O Zapp autentica por Bearer; o Evolution usa header `apikey`.
          Authorization: `Bearer ${config.apiKey}`,
          // Etapa 18: versão do contrato no mesmo request da autenticação.
          "X-Api-Version": API_VERSION,
        },
        body: JSON.stringify({
          ...payload,
          ...(config.instance ? { instance: config.instance } : {}),
        }),
        signal: controller.signal,
      });

      const body = await response.text().catch(() => "");
      if (!response.ok) {
        // Corpo do erro ajuda o operador a distinguir sessão caída de número
        // inexistente — 401/403 = credencial, 4xx = destinatário.
        if (statusDeQueda(response.status)) circuitoZapp.registrarFalha(response.status);
        return failureResult(response.status, response.statusText, body);
      }
      circuitoZapp.registrarSucesso();

      const { messageId } = parseZappAccepted(body);
      // Forma de sucesso preservada (`{success:true}`) para não quebrar quem já
      // compara o resultado por igualdade; o id entra só quando o Zapp manda.
      return messageId ? { success: true, providerMessageId: messageId } : { success: true };
    } catch (error) {
      circuitoZapp.registrarFalha(0);
      return networkFailure(error, timeoutMs);
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Etapa 50: leitura (GET) com a mesma autenticacao, versao e disjuntor do
   * envio. Devolve o corpo cru quando 2xx para cada leitor validar o schema.
   */
  async function get(path: string): Promise<{ result: TextChannelResult; body?: string }> {
    const bloqueio = circuitoAberto();
    if (bloqueio) return { result: bloqueio };
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await doFetch(`${base}${path}`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          "X-Api-Version": API_VERSION,
        },
        signal: controller.signal,
      });
      const body = await response.text().catch(() => "");
      if (!response.ok) {
        if (statusDeQueda(response.status)) circuitoZapp.registrarFalha(response.status);
        return { result: failureResult(response.status, response.statusText, body) };
      }
      circuitoZapp.registrarSucesso();
      return { result: { success: true }, body };
    } catch (error) {
      circuitoZapp.registrarFalha(0);
      return { result: networkFailure(error, timeoutMs) };
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Envia pela porta única do ecossistema (`external-send-message`).
   *
   * `null` só significa "não há porta configurada" — nesse caso quem chama
   * decide. Falha da porta é resultado, nunca convite para reenviar por outro
   * caminho.
   */
  async function postViaPort(
    formattedDestination: string,
    text: string,
    options: SendOptions | undefined,
    media?: { dataUrl: string; caption?: string },
  ): Promise<TextChannelResult | null> {
    const port = config.externalSend;
    if (!port) return null;

    const bloqueio = circuitoAberto();
    if (bloqueio) return bloqueio;

    const isGroup = isWhatsAppGroupJid(formattedDestination);
    // Chave do grupo no cadastro do Zapp: o sufixo `@g.us` é do WhatsApp, não
    // do `group_keys` (o JID cru é o que o item 5 do REPROVADO recusa).
    const groupKey = isGroup ? options?.groupKey : undefined;
    // Pessoa: o contrato aceita e-mail (caminho normal, resolve o colaborador
    // no espelho do DP) e também telefone E.164 para quem não tem e-mail.
    const contato = !isGroup
      ? (options?.collaboratorEmail
        ? { email: options.collaboratorEmail }
        : { phone: formattedDestination })
      : null;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      // A porta transporta mídia só por URL (`media.url`, até
      // PORT_MEDIA_URL_MAX): data URL maior que isso não cabe no contrato e é
      // recusada em vez de virar transporte direto.
      const mediaUrl = media && media.dataUrl.length <= PORT_MEDIA_URL_MAX ? media.dataUrl : null;
      if (media && !mediaUrl) {
        return {
          success: false,
          error:
            "Porta do Zapp transporta mídia só por URL: imagem maior que o limite do contrato",
          errorCode: "media_unsupported_by_port",
          action: "alert",
        };
      }
      const response = await doFetch(port.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          // Contrato do canal: o único segredo aceito de fora do Zapp.
          "x-cron-secret": port.secret,
          // Etapa 18: mesma versão do contrato do transporte direto.
          "X-Api-Version": API_VERSION,
        },
        body: JSON.stringify({
          action: "send",
          project: port.project ?? "lalamove",
          // Com mídia, o texto vai como legenda (contrato: `text` = caption).
          text: media ? (media.caption ?? "") : text,
          // Público é obrigatório no contrato: `group` manda por chave/JID de
          // grupo, `collaborator` por e-mail do espelho do DP (item 1 da #1180).
          audience: isGroup ? "group" : "collaborator",
          ...(isGroup
            ? (groupKey ? { group_keys: [groupKey] } : { group_jids: [formattedDestination] })
            : { recipients: [contato!] }),
          // Idempotência do Zapp: repetir o mesmo alerta não duplica a mensagem.
          ...(mediaUrl
            ? {
              media: {
                url: mediaUrl,
                ...(media?.dataUrl.includes(";")
                  ? { mimetype: media.dataUrl.slice(5, media.dataUrl.indexOf(";")) }
                  : {}),
              },
            }
            : {}),
          ...(options?.clientMessageId ? { request_id: options.clientMessageId } : {}),
        }),
        signal: controller.signal,
      });

      const body = await response.text().catch(() => "");
      if (!response.ok) {
        if (statusDeQueda(response.status)) circuitoZapp.registrarFalha(response.status);
        // Porta recusou: é veredito, não motivo para tentar outro caminho.
        // 401/403 = segredo errado (give_up + alerta); 5xx = porta fora (retry).
        return failureResult(response.status, response.statusText, body);
      }

      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(body) as Record<string, unknown>;
      } catch {
        // 2xx sem JSON: a porta aceitou, mas sem rastreio (igual ao direto).
        return { success: true };
      }

      circuitoZapp.registrarSucesso();
      const results = Array.isArray(parsed.results) ? parsed.results as Array<Record<string, unknown>> : [];
      const sent = results.find((r) => r.status === "sent");
      const duplicate = results.find((r) => r.status === "duplicate");
      if (sent || duplicate || (parsed.ok === true && Number(parsed.delivered ?? 0) > 0)) {
        const messageId = typeof sent?.message_id === "string" ? sent.message_id : null;
        return messageId ? { success: true, providerMessageId: messageId } : { success: true };
      }

      const failed = results.find((r) => r.status === "failed");
      const errorCode = typeof failed?.error_code === "string" ? failed.error_code : "provider_rejected";
      return {
        success: false,
        errorCode,
        action: actionForErrorCode(errorCode) ?? "alert",
        error: `Zapp external-send-message recusou: ${errorCode}`,
      };
    } catch (error) {
      circuitoZapp.registrarFalha(0);
      return networkFailure(error, timeoutMs);
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    name: "zapp",

    async sendText(
      number: string,
      text: string,
      options?: SendOptions,
    ): Promise<TextChannelResult> {
      const formattedNumber = normalizeZappDestination(number);
      if (!formattedNumber) {
        return { success: false, error: "Destinatário vazio ou inválido", errorCode: "invalid_number", action: "fallback" };
      }

      const viaPort = await postViaPort(formattedNumber, text, options);
      if (viaPort) return viaPort;

      // Com porta configurada não existe outro caminho: telefone cru era o que
      // a #1088 fazia de errado (item 5) e o transporte direto escapava da
      // idempotência (item 2). Sem porta, o direto segue valendo (dev).
      if (config.externalSend) {
        return {
          success: false,
          error: "Destinatário sem endereço aceito pela porta do Zapp (use colaborador por e-mail/id)",
          errorCode: "invalid_number",
          action: "fallback",
        };
      }

      return await post("/messages/send-text", {
        number: formattedNumber,
        text,
        ...correlationFields(options),
      });
    },

    async sendMedia(
      number: string,
      dataUrl: string,
      caption?: string,
      options?: SendOptions,
    ): Promise<TextChannelResult> {
      const formattedNumber = normalizeZappDestination(number);
      if (!formattedNumber) {
        return { success: false, error: "Destinatário vazio ou inválido", errorCode: "invalid_number", action: "fallback" };
      }
      if (!dataUrl.startsWith("data:image/")) {
        return { success: false, error: "Mídia não é um data URL de imagem", errorCode: "media_invalid", action: "alert" };
      }

      // Mídia sai pela mesma porta do texto (item 3 da #1180): o caminho
      // direto escapava da resolução de destinatário e do registro de tentativa.
      const viaPort = await postViaPort(formattedNumber, caption ?? "", options, {
        dataUrl,
        ...(caption ? { caption } : {}),
      });
      if (viaPort) return viaPort;
      if (config.externalSend) {
        return {
          success: false,
          error: "Porta do Zapp não configurada para mídia (sem fallback direto)",
          errorCode: "media_unsupported_by_port",
          action: "alert",
        };
      }

      return await post("/messages/send-media", {
        number: formattedNumber,
        mediatype: "image",
        mimetype: dataUrl.slice(5, dataUrl.indexOf(";")),
        media: dataUrl.slice(dataUrl.indexOf(",") + 1),
        ...(caption ? { caption } : {}),
        ...correlationFields(options),
      });
    },

    async sendGroup(
      groupId: string,
      text: string,
      options?: SendOptions,
    ): Promise<TextChannelResult> {
      const jid = normalizeZappGroupId(groupId);
      if (!jid) {
        return {
          success: false,
          error: "Grupo vazio ou JID inválido (esperado <digitos>@g.us)",
          errorCode: "invalid_number",
          action: "fallback",
        };
      }

      // Grupo de trabalho sai pela porta (item 1 do REPROVADO da #1088). Com a
      // porta configurada não existe caminho direto: sem chave de grupo
      // cadastrada, a recusa é explícita.
      if (config.externalSend) {
        // Sem chave cadastrada o grupo sai por `group_jids` (JID é endereço
        // aceito pelo contrato). Inventar `group_key` a partir do JID, como
        // antes, mandava uma chave que não existe no Zapp (item 4 da #1180).
        const viaPort = await postViaPort(jid, text, options);
        if (viaPort) return viaPort;
        return {
          success: false,
          error: "Grupo não aceito pela porta do Zapp (use group_keys ou JID @g.us)",
          errorCode: "invalid_number",
          action: "fallback",
        };
      }

      return await post("/messages/send-text", {
        number: jid,
        text,
        ...correlationFields(options),
      });
    },

    async sendLocation(
      number: string,
      location: ZappLocation,
      options?: SendOptions,
    ): Promise<TextChannelResult> {
      const formattedNumber = normalizeZappDestination(number);
      if (!formattedNumber) {
        return { success: false, error: "Destinatário vazio ou inválido", errorCode: "invalid_number", action: "fallback" };
      }
      if (!location || !coordenadasValidas(location)) {
        return payloadInvalido("Coordenadas inválidas (lat -90..90, lng -180..180)");
      }
      if (config.externalSend) return portaSemTipo("localização");

      return await post("/messages/send-location", {
        number: formattedNumber,
        lat: location.lat,
        lng: location.lng,
        ...(location.name ? { name: location.name } : {}),
        ...(location.address ? { address: location.address } : {}),
        ...correlationFields(options),
      });
    },

    async sendContact(
      number: string,
      contact: ZappContact,
      options?: SendOptions,
    ): Promise<TextChannelResult> {
      const formattedNumber = normalizeZappDestination(number);
      if (!formattedNumber) {
        return { success: false, error: "Destinatário vazio ou inválido", errorCode: "invalid_number", action: "fallback" };
      }
      if (!contact || !contatoValido(contact)) {
        return payloadInvalido("Contato exige nome e telefone preenchidos");
      }
      if (config.externalSend) return portaSemTipo("contato");

      return await post("/messages/send-contact", {
        number: formattedNumber,
        name: contact.name,
        phone: contact.phone,
        ...(contact.company ? { company: contact.company } : {}),
        ...correlationFields(options),
      });
    },

    async sendChoice(
      number: string,
      text: string,
      choices: ZappChoice[],
      options?: SendOptions,
    ): Promise<TextChannelResult> {
      const formattedNumber = normalizeZappDestination(number);
      if (!formattedNumber) {
        return { success: false, error: "Destinatário vazio ou inválido", errorCode: "invalid_number", action: "fallback" };
      }
      if (typeof text !== "string" || !text.trim()) {
        return payloadInvalido("Escolha exige texto da pergunta");
      }
      if (!escolhasValidas(choices)) {
        return payloadInvalido(
          "Escolha exige 2 a 10 opcoes com id, rotulo e digito unico de 1-2 algarismos",
        );
      }
      if (config.externalSend) return portaSemTipo("escolha");

      return await post("/messages/send-choice", {
        number: formattedNumber,
        text,
        choices: choices.map((c) => ({ id: c.id, digit: c.digit, label: c.label })),
        ...correlationFields(options),
      });
    },

    async getMessage(messageId: string): Promise<ZappReadResult<ZappMessageState>> {
      const id = (messageId ?? "").trim();
      if (!id) return payloadInvalido("messageId vazio");
      if (config.externalSend) return portaSemTipo("consulta de mensagem");

      const { result, body } = await get(`/messages/${encodeURIComponent(id)}`);
      if (!result.success || !body) return result;

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(body) as Record<string, unknown>;
      } catch {
        return {
          success: false,
          error: "Zapp /messages/{id} devolveu corpo nao-JSON",
          errorCode: "provider_rejected",
          action: "alert",
        };
      }
      const status = typeof parsed.status === "string" ? parsed.status.trim() : "";
      const idValue = typeof parsed.message_id === "string" ? parsed.message_id.trim() : "";
      if (!idValue || !status) {
        return {
          success: false,
          error: "Resposta sem message_id/status",
          errorCode: "provider_rejected",
          action: "alert",
        };
      }
      return {
        success: true,
        data: {
          messageId: idValue,
          status,
          ...(typeof parsed.code === "string" ? { code: parsed.code } : {}),
          ...(typeof parsed.occurred_at === "string" ? { occurredAt: parsed.occurred_at } : {}),
          ...(typeof parsed.sequence === "number" ? { sequence: parsed.sequence } : {}),
        },
      };
    },

    async health(): Promise<ZappReadResult<ZappHealth>> {
      if (config.externalSend) return portaSemTipo("consulta de saude");

      const { result, body } = await get("/health");
      if (!result.success || !body) return result;

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(body) as Record<string, unknown>;
      } catch {
        return {
          success: false,
          error: "Zapp /health devolveu corpo nao-JSON",
          errorCode: "provider_rejected",
          action: "alert",
        };
      }
      const connection = typeof parsed.connection === "string" ? parsed.connection : "";
      const estados: ZappHealth["connection"][] = ["connected", "connecting", "disconnected", "paused"];
      if (!(estados as string[]).includes(connection)) {
        return {
          success: false,
          error: "Resposta de saude sem connection valida",
          errorCode: "provider_rejected",
          action: "alert",
        };
      }
      const pending = typeof parsed.pending === "number" && parsed.pending >= 0 ? parsed.pending : 0;
      return {
        success: true,
        data: {
          connection: connection as ZappHealth["connection"],
          pending,
          ...(typeof parsed.provider === "string" ? { provider: parsed.provider } : {}),
        },
      };
    },
  };
}

/**
 * Lê as variáveis de ambiente e devolve o canal, ou `null` quando não configurado.
 * Nunca lança: falta de secret não pode derrubar o despacho de alerta.
 */
export function zappChannelFromEnv(
  env: (key: string) => string | undefined = (k) => Deno.env.get(k),
  fetchImpl?: typeof fetch,
): TextChannel | null {
  const apiUrl = env("ZAPP_API_URL");
  const apiKey = env("ZAPP_API_KEY");
  if (!apiUrl || !apiKey) return null;

  // Porta única do ecossistema (decisão do dono, 14/12): quando URL e segredo
  // existem, o texto sai por `external-send-message`; sem eles o canal direto
  // continua valendo, então nenhum ambiente fica sem envio.
  const portUrl = env("ZAPP_EXTERNAL_SEND_URL");
  const portSecret = env("ZAPP_EXTERNAL_SEND_SECRET");

  return createZappChannel({
    apiUrl,
    apiKey,
    instance: env("ZAPP_INSTANCE_NAME"),
    fetchImpl,
    ...(portUrl && portSecret
      ? { externalSend: { url: portUrl, secret: portSecret, project: env("ZAPP_EXTERNAL_SEND_PROJECT") ?? "lalamove" } }
      : {}),
  });
}
