/**
 * Decisão do dono (14/12/2026): aviso a colaborador da Promo Brindes sai pelo
 * WhatsApp do Zapp Web V2 — não por tarefa/comentário no Bitrix24.
 *
 * O que o alerta tem hoje é `alert_configurations.bitrix24_user_ids`: IDs
 * numéricos do portal, sem telefone. O Zapp precisa do telefone, então este
 * módulo resolve ID -> telefone em duas fontes, nesta ordem:
 *
 *   1. o próprio Bitrix (`user.get`): `WORK_PHONE` -> `PERSONAL_MOBILE` ->
 *      `PERSONAL_PHONE`, normalizados para E.164;
 *   2. `ext_colaboradores`, o espelho somente-leitura do Departamento_Pessoal_V3
 *      (dono único do cadastro de pessoa no ecossistema), casado por e-mail.
 *
 * Quem não resolve telefone em nenhuma das duas volta marcado como
 * `semTelefone` — o chamador decide (contingência explícita), nunca inventa
 * destinatário.
 */
import { normalizePhone } from "../phone.ts";
import { DEFAULT_TIMEOUT_MS, postRaw } from "../http.ts";
import { resolverDominioBitrix24, urlPortalBitrix24 } from "../bitrix24-domain.ts";

/** Usuário do portal como o Bitrix devolve em `user.get`, já reduzido ao que importa. */
export interface ContatoBitrix {
  bitrixUserId: number;
  nome: string | null;
  email: string | null;
  /** Telefones crus do portal, na ordem em que devem ser tentados. */
  telefones: string[];
}

/** Colaborador com destino de WhatsApp resolvedor. */
export interface DestinoColaborador {
  bitrixUserId: number;
  nome: string | null;
  /** E.164 (`+55...`). */
  phone: string;
  origem: "bitrix_user" | "espelho_dp";
  /**
   * E-mail do colaborador no portal — mesma chave usada para casar o espelho do
   * DP. É o endereço que a porta do Zapp aceita (`recipients:[{email}]`); sem
   * ele a porta recusa o telefone cru.
   */
  email: string | null;
}

export interface ResolucaoColaboradores {
  destinos: DestinoColaborador[];
  /** IDs que a API não devolveu (usuário removido do portal) ou sem contato. */
  semTelefone: ContatoBitrix[];
  /** IDs pedidos que nem apareceram no `user.get`. */
  faltando: number[];
  /** Erro que impediu a resolução inteira (token, domínio, rede). */
  erro?: string;
}

/** Linha do espelho do DP que interessa aqui (sem CPF, salário ou endereço). */
export interface ColaboradorEspelho {
  nome: string | null;
  email: string | null;
  telefone: string | null;
  celular: string | null;
}

function texto(valor: unknown): string | null {
  if (typeof valor === "string") {
    const t = valor.trim();
    return t === "" ? null : t;
  }
  if (typeof valor === "number" && Number.isFinite(valor)) return String(valor);
  return null;
}

/** E-mail normalizado para casar Bitrix com o espelho (case-insensitive). */
export function chaveEmail(email: unknown): string | null {
  const t = texto(email);
  return t ? t.toLowerCase() : null;
}

/**
 * Nome do usuário no portal: o Bitrix manda `NAME`/`LAST_NAME` separados e
 * `NAME` pode vir vazio. Só serve para log e para o texto do aviso.
 */
function nomeDoUsuario(row: Record<string, unknown>): string | null {
  const partes = [texto(row.NAME), texto(row.LAST_NAME)].filter(
    (p): p is string => !!p,
  );
  if (partes.length > 0) return partes.join(" ");
  return texto(row.EMAIL);
}

/**
 * Traduz o corpo de `user.get` para `ContatoBitrix[]`. Tolerante de propósito:
 * campo ausente no portal é normal, e corpo com `error` (token vencido) é
 * responsabilidade de quem chamou (a função de rede devolve `erro`).
 */
export function parseUsuariosBitrix(body: unknown): ContatoBitrix[] {
  const resultado = (body as { result?: unknown } | null)?.result;
  if (!Array.isArray(resultado)) return [];

  const contatos: ContatoBitrix[] = [];
  for (const item of resultado) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const id = Number(row.ID ?? row.id);
    if (!Number.isInteger(id) || id <= 0) continue;
    const telefones = [row.WORK_PHONE, row.PERSONAL_MOBILE, row.PERSONAL_PHONE]
      .map((v) => texto(v))
      .filter((v): v is string => !!v);
    contatos.push({
      bitrixUserId: id,
      nome: nomeDoUsuario(row),
      email: chaveEmail(row.EMAIL),
      telefones,
    });
  }
  return contatos;
}

/** Primeiro telefone do portal que é número utilizável, em E.164. */
export function telefoneDoContato(contato: ContatoBitrix): string | null {
  for (const bruto of contato.telefones) {
    const e164 = normalizePhone(bruto);
    if (e164) return e164;
  }
  return null;
}

/**
 * Resolve os destinos sem rede: telefone do portal quando existe; senão casa o
 * e-mail do usuário com o espelho do DP e usa `celular` (preferido) ou
 * `telefone`.
 */
export function resolverDestinos(
  contatos: ContatoBitrix[],
  espelho: ColaboradorEspelho[],
  idsPedidos: number[],
): ResolucaoColaboradores {
  const porEmail = new Map<string, ColaboradorEspelho>();
  for (const linha of espelho) {
    const chave = chaveEmail(linha.email);
    if (chave && !porEmail.has(chave)) porEmail.set(chave, linha);
  }

  const destinos: DestinoColaborador[] = [];
  const semTelefone: ContatoBitrix[] = [];
  const vistos = new Set<number>();
  const telefonesUsados = new Set<string>();

  for (const contato of contatos) {
    vistos.add(contato.bitrixUserId);
    const doPortal = telefoneDoContato(contato);
    if (doPortal) {
      // O mesmo colaborador pode estar em dois cargos; o telefone é o destino,
      // não o ID, então repetido não pode virar mensagem repetida.
      if (!telefonesUsados.has(doPortal)) {
        telefonesUsados.add(doPortal);
        destinos.push({
          bitrixUserId: contato.bitrixUserId,
          nome: contato.nome,
          phone: doPortal,
          origem: "bitrix_user",
          email: contato.email,
        });
      }
      continue;
    }

    const linha = contato.email ? porEmail.get(contato.email) : undefined;
    const doEspelho = linha
      ? (normalizePhone(linha.celular) ?? normalizePhone(linha.telefone))
      : null;
    if (doEspelho) {
      if (!telefonesUsados.has(doEspelho)) {
        telefonesUsados.add(doEspelho);
        destinos.push({
          bitrixUserId: contato.bitrixUserId,
          nome: linha?.nome ?? contato.nome,
          phone: doEspelho,
          origem: "espelho_dp",
          email: contato.email ?? linha?.email ?? null,
        });
      }
      continue;
    }

    semTelefone.push(contato);
  }

  const faltando = idsPedidos.filter((id) => !vistos.has(id));
  return { destinos, semTelefone, faltando };
}

/** Credencial do portal, lida como o resto do repo já lê (`bitrix24_tokens`). */
export interface TokenBitrix {
  access_token: string;
  domain: string;
}

export interface OpcoesBuscaBitrix {
  ids: number[];
  token: TokenBitrix;
  env?: (key: string) => string | undefined;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/**
 * `user.get` em lote. Devolve `erro` em vez de lançar: a falta de um aviso não
 * pode derrubar o despacho dos outros canais do alerta.
 */
export async function buscarUsuariosBitrix(
  opcoes: OpcoesBuscaBitrix,
): Promise<{ contatos: ContatoBitrix[]; erro?: string }> {
  const env = opcoes.env ?? ((k: string) => Deno.env.get(k));
  const fetchImpl = opcoes.fetchImpl ?? fetch;
  const timeoutMs = opcoes.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  const dominio = resolverDominioBitrix24({ get: env }, opcoes.token.domain);
  if (!dominio.ok) return { contatos: [], erro: dominio.motivo };

  // `user.get` aceita `FILTER[ID][]=`. Acima disso o portal trunca; a lista de
  // responsáveis de um alerta é curta, mas cortar em 50 evita request gigante.
  const ids = opcoes.ids.filter((id) => Number.isInteger(id) && id > 0).slice(0, 50);
  if (ids.length === 0) return { contatos: [] };

  const params = new URLSearchParams();
  for (const id of ids) params.append("FILTER[ID][]", String(id));

  try {
    const response = await postRaw(
      `${urlPortalBitrix24(dominio.domain)}/rest/user.get.json`,
      {
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        // Igual a `tasks.task.add` neste repo: o auth vai no corpo para o token
        // não entrar na URL e vazar no texto do erro do fetch.
        body: `auth=${encodeURIComponent(opcoes.token.access_token)}&${params.toString()}`,
      },
      timeoutMs,
      fetchImpl,
    );

    const corpo = await response.json().catch(() => ({}));
    if (!response.ok) {
      return { contatos: [], erro: `Bitrix24 user.get: ${response.status} ${response.statusText}` };
    }
    // REST do Bitrix devolve 200 com `{error, error_description}` em erro de
    // negócio (token vencido, escopo faltando).
    const erro = texto((corpo as { error_description?: unknown }).error_description) ??
      texto((corpo as { error?: unknown }).error);
    if ((corpo as { result?: unknown }).result === undefined) {
      return { contatos: [], erro: `Bitrix24 user.get sem result: ${erro ?? "motivo desconhecido"}` };
    }
    return { contatos: parseUsuariosBitrix(corpo) };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return { contatos: [], erro: `Bitrix24 user.get falhou: ${msg}` };
  }
}

/** Cliente Supabase mínimo — só o que este módulo usa. */
interface SupabaseLike {
  from: (tabela: string) => {
    select: (colunas: string) => {
      in: (
        coluna: string,
        valores: string[],
      ) => PromiseLike<{ data: unknown[] | null; error: { message?: string } | null }>;
    };
  };
}

/** Linhas do espelho do DP para os e-mails dados, sem dado sensível. */
export async function buscarEspelhoColaboradores(
  supabase: SupabaseLike,
  emails: string[],
): Promise<ColaboradorEspelho[]> {
  const alvos = [...new Set(emails.map((e) => chaveEmail(e)).filter((e): e is string => !!e))];
  if (alvos.length === 0) return [];

  const { data, error } = await supabase
    .from("ext_colaboradores")
    .select("nome,email,telefone,celular")
    .in("email", alvos);
  if (error || !Array.isArray(data)) return [];

  return data.map((linha) => {
    const row = linha as Record<string, unknown>;
    return {
      nome: texto(row.nome),
      email: chaveEmail(row.email),
      telefone: texto(row.telefone),
      celular: texto(row.celular),
    };
  });
}

export interface OpcoesResolucao {
  supabase: SupabaseLike;
  ids: number[];
  token: TokenBitrix | null;
  env?: (key: string) => string | undefined;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/**
 * Caminho completo (rede + espelho) usado pelo `send-notification`. Sem token do
 * portal ainda dá para resolver pelo espelho do DP — por isso a busca no Bitrix
 * é opcional, não pré-requisito.
 */
export async function resolverColaboradoresParaZapp(
  opcoes: OpcoesResolucao,
): Promise<ResolucaoColaboradores> {
  const idsPedidos = opcoes.ids.filter((id) => Number.isInteger(id) && id > 0);
  if (idsPedidos.length === 0) return { destinos: [], semTelefone: [], faltando: [] };

  let contatos: ContatoBitrix[] = [];
  let erro: string | undefined;
  if (opcoes.token) {
    const busca = await buscarUsuariosBitrix({
      ids: idsPedidos,
      token: opcoes.token,
      env: opcoes.env,
      fetchImpl: opcoes.fetchImpl,
      timeoutMs: opcoes.timeoutMs,
    });
    contatos = busca.contatos;
    erro = busca.erro;
  } else {
    erro = "Bitrix24 not connected";
  }

  const emails = contatos.map((c) => c.email).filter((e): e is string => !!e);
  const espelho = await buscarEspelhoColaboradores(opcoes.supabase, emails);
  const resolucao = resolverDestinos(contatos, espelho, idsPedidos);

  // IDs que o portal não devolveu: sem e-mail não há como casar com o espelho,
  // então entram como faltando (o chamador registra e decide a contingência).
  return erro ? { ...resolucao, erro } : resolucao;
}