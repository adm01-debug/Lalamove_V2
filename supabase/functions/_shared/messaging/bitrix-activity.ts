/**
 * Etapa 118 do plano de mensageria: cada mensagem do ledger (`notification_messages`)
 * vira uma atividade no card do SPA 1690 do Bitrix24, para a operacao ver no CRM o
 * que foi dito ao motorista/contato sem abrir outro sistema.
 *
 * Funcoes puras de proposito: a edge `bitrix24-spa-sync` faz so o I/O (buscar a
 * mensagem, chamar `crm.timeline.comment.add`, gravar `bitrix24_activities`).
 * Texto de card e regra de negocio, entao fica aqui e tem teste proprio.
 */

/** Coluna `activity_type` de `bitrix24_activities` para mensagem do ledger. */
export const TIPO_MENSAGEM_ENVIADA = "driver_message";
export const TIPO_MENSAGEM_RECEBIDA = "driver_reply";

/** `body_preview` e livre; o card do CRM nao precisa do texto inteiro. */
export const LIMITE_PREVIA = 280;
/** Bitrix aceita comentario longo, mas descricao gigante vira ruido na timeline. */
export const LIMITE_DESCRICAO = 1200;

export interface MensagemParaAtividade {
  direction: string;
  channel: string;
  event: string;
  role: string;
  status: string;
  template_key?: string | null;
  body_preview?: string | null;
  error_code?: string | null;
}

export interface AtividadeDaMensagem {
  activity_type: string;
  subject: string;
  description: string;
}

const CANAIS: Record<string, string> = {
  whatsapp: "WhatsApp",
  sms: "SMS",
  email: "e-mail",
  slack: "Slack",
  n8n: "n8n",
};

const PAPEIS: Record<string, string> = {
  driver: "motorista",
  pickup_contact: "contato da coleta",
  delivery_contact: "contato da entrega",
  internal: "interno",
};

// Status que significam "nao chegou": o card precisa dizer isso na primeira linha,
// senao a operacao le "mensagem enviada" e acha que o motorista foi avisado.
const STATUS_SEM_ENTREGA = new Set(["failed", "uncertain", "expired", "suppressed"]);

/** `DRIVER_CONFIRMATION_DUE` -> `driver confirmation due`. Codigo desconhecido nao quebra. */
export function humanizarCodigo(codigo: string): string {
  const partes = codigo.trim().split("_").filter(Boolean);
  if (partes.length === 0) return "evento sem nome";
  return partes.join(" ").toLowerCase();
}

/** Uma linha so: previa do ledger pode ter quebra vinda do provedor. */
function umaLinha(texto: string): string {
  return texto.replace(/\s+/gu, " ").trim();
}

/** Corta preservando quebras: a descricao do card e multi-linha de proposito. */
function cortar(texto: string, limite: number): string {
  const limpo = texto.trim();
  if (limpo.length <= limite) return limpo;
  // -1 para o reticulo caber dentro do limite.
  return `${limpo.slice(0, limite - 1).trimEnd()}…`;
}

/**
 * Monta tipo/subject/description do card. `direction` decide o tipo: toda linha
 * `inbound` do ledger e uma resposta recebida, qualquer outro valor e envio
 * (coluna tem DEFAULT 'outbound' e CHECK de dois valores).
 */
export function planejarAtividadeMensagem(mensagem: MensagemParaAtividade): AtividadeDaMensagem {
  const recebida = mensagem.direction === "inbound";
  const evento = humanizarCodigo(mensagem.event);
  const canal = CANAIS[mensagem.channel] ?? mensagem.channel;
  const papel = PAPEIS[mensagem.role] ?? mensagem.role;

  const primeiraLinha = recebida
    ? `Resposta recebida · ${evento}`
    : `Mensagem enviada · ${evento}`;

  const falhou = !recebida && STATUS_SEM_ENTREGA.has(mensagem.status);
  const assunto = falhou
    ? `${primeiraLinha} (${mensagem.error_code ? `falhou: ${mensagem.error_code}` : mensagem.status})`
    : primeiraLinha;

  const linhas = [
    `Canal: ${canal}`,
    `Destinatario: ${papel}`,
    `Status: ${mensagem.status}`,
  ];
  if (mensagem.template_key) linhas.push(`Modelo: ${mensagem.template_key}`);
  if (mensagem.error_code) linhas.push(`Codigo do erro: ${mensagem.error_code}`);
  if (mensagem.body_preview) {
    linhas.push("", `Previa: "${cortar(umaLinha(mensagem.body_preview), LIMITE_PREVIA)}"`);
  }

  return {
    activity_type: recebida ? TIPO_MENSAGEM_RECEBIDA : TIPO_MENSAGEM_ENVIADA,
    subject: cortar(assunto, LIMITE_DESCRICAO),
    description: cortar(linhas.join("\n"), LIMITE_DESCRICAO),
  };
}