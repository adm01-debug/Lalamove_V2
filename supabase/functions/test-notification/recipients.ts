import { normalizePhone } from "../_shared/phone.ts";

/**
 * Etapa 032: o teste de notificação despacha pelo canal real da empresa
 * (Evolution/Zapp, Resend), então aceitar o destinatário que o corpo mandar
 * transformava o servidor em disparador de WhatsApp/e-mail para qualquer número.
 *
 * O motor tem a mesma regra: destinatário arbitrário só entra quando quem chama
 * é `service_role` (send-notification/index.ts:570). Aqui é o oposto — o teste é
 * chamado pelo painel autenticado, com papel admin/manager —, então o destino
 * precisa bater com o que já está gravado em `alert_configurations`.
 *
 * `slack_channels` fica de fora: canal de Slack não é destino de mensagem
 * arbitrária, é só onde a mensagem aparece dentro do próprio workspace.
 */
const DESTINO_POR_CANAL: Record<string, string> = {
  whatsapp: "whatsapp_numbers",
  email: "email_addresses",
};

export type ResultadoDestinatarios =
  | { ok: true; recipients: string[] }
  | { ok: false; mensagem: string };

/** Chave de comparação de telefone: E.164 quando dá, senão só os dígitos. */
function chaveTelefone(valor: string): string {
  return normalizePhone(valor) ?? valor.replace(/\D/g, "");
}

function chaveEmail(valor: string): string {
  return valor.trim().toLowerCase();
}

/**
 * Confere cada destinatário pedido contra a lista salva na configuração do
 * alerta. Um único destino fora da lista derruba a requisição inteira — devolver
 * sucesso parcial esconderia do operador que o teste não provou o canal de um
 * dos números.
 *
 * Configuração vazia não é allowlist vazia: sem nenhum destino salvo, nada passa.
 * Deixar passar "porque ainda não configurou" reabriria exatamente o buraco.
 */
export function filtrarDestinatariosPermitidos(
  canal: string,
  pedidos: string[] | undefined,
  configurados: string[] | null | undefined,
): ResultadoDestinatarios {
  const campo = DESTINO_POR_CANAL[canal];
  if (!campo) return { ok: true, recipients: [] };

  const chave = canal === "whatsapp" ? chaveTelefone : chaveEmail;
  const permitidos = new Set(
    (configurados ?? []).filter((v) => typeof v === "string" && v.trim() !== "").map(chave),
  );

  if (permitidos.size === 0) {
    return {
      ok: false,
      mensagem:
        `Nenhum destinatário de ${canal} salvo nesta configuração. ` +
        `Adicione o destino em ${campo} antes de testar o envio.`,
    };
  }

  const alvos = (pedidos ?? []).filter((v) => typeof v === "string" && v.trim() !== "");
  if (alvos.length === 0) {
    return { ok: false, mensagem: `Nenhum destinatário de ${canal} informado para o teste` };
  }

  const fora = alvos.filter((v) => !permitidos.has(chave(v)));
  if (fora.length > 0) {
    return {
      ok: false,
      mensagem:
        `Destinatário fora da configuração do alerta: ${fora.join(", ")}. ` +
        `O teste só envia para o que está salvo em ${campo}.`,
    };
  }

  return { ok: true, recipients: alvos };
}
