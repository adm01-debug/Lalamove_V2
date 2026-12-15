/**
 * Etapa 59 do plano Google Maps (D1) — resolução e normalização de telefone.
 *
 * O trigger `geo_evaluate_tracking` grava `metadata.recipients[].to` direto do
 * cadastro (`pickup_contact_phone`, `lalamove_stops.contact_phone`). Esses
 * campos chegam em formatos que o provedor de WhatsApp recusa: `(41) 99999-8888`,
 * `+55 41 99999-8888`, `41999998888`. Pior: pedido sem contato às vezes vem com
 * máscara (`****`), que parece telefone e não é.
 *
 * Aqui o número vira E.164 (`+5541999998888`) ou é rejeitado explicitamente, para
 * o descarte ser visível no log em vez de virar erro 400 do provedor.
 */

/** Marcador de telefone censurado — comum em exportações de CRM/ERP. */
const MASK_CHARS = /[*#xX]/;

/**
 * Decisão do dono (14/12/2026): mensagem a colaborador e a grupo de trabalho sai
 * pelo WhatsApp do Zapp Web V2. Grupo no WhatsApp não tem telefone — o destino é
 * o JID `<id>@g.us`. Vive aqui (e não em `channels/zapp.ts`) porque o front
 * também precisa distinguir os dois ao salvar destinatários.
 */
const GROUP_JID = /^\d{6,}@g\.us$/i;

/** Destino é grupo de WhatsApp (JID `@g.us`), não telefone. */
export function isWhatsAppGroupJid(raw: unknown): boolean {
  return typeof raw === "string" && GROUP_JID.test(raw.trim());
}

/**
 * Normaliza o id do grupo de trabalho para o JID `<digitos>@g.us`.
 *
 * O operador costuma colar só o id numérico (o WhatsApp Web mostra o grupo pelo
 * nome, não pelo JID) e o Zapp recusa destino sem sufixo como se fosse telefone.
 * Qualquer `@` que não seja `@g.us` é recusado: `@s.whatsapp.net` aqui viraria
 * envio para uma conversa de grupo que não existe.
 *
 * Não use em campo que aceita telefone e grupo na mesma lista: um número com
 * DDI (13 dígitos) cairia aqui como id de grupo. Só chame sabendo que o campo é
 * de grupo.
 */
export function normalizeGroupJid(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const at = trimmed.indexOf("@");
  if (at >= 0 && !/^@g\.us$/i.test(trimmed.slice(at))) return null;
  const digits = (at >= 0 ? trimmed.slice(0, at) : trimmed).replace(/\D/g, "");
  // Mesmo limite do CHECK do banco: id curto é digitação faltando dígito, id
  // longo demais não é grupo do WhatsApp.
  if (digits.length < 10 || digits.length > 25) return null;
  return `${digits}@g.us`;
}

/**
 * Telefone brasileiro em E.164. Aceita fixo (10 dígitos) e celular (11), com ou
 * sem DDI 55 e com ou sem o `0` de discagem. Devolve `null` quando não há número
 * utilizável — quem chama decide o que fazer (log, `no_recipient`, fallback).
 */
export function normalizePhone(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  // Máscara (`****`, `##`, `9999****`) não é número: rejeitar antes de tirar os
  // não-dígitos, senão `****` viraria string vazia e depois `null` por acidente.
  if (MASK_CHARS.test(trimmed)) return null;

  let digits = trimmed.replace(/\D/g, "");
  if (digits === "") return null;

  // `00` de operadora internacional e `0` de discagem local.
  if (digits.startsWith("00")) digits = digits.slice(2);
  while (digits.startsWith("0")) digits = digits.slice(1);

  // DDI 55 na frente: 12 ou 13 dígitos totais.
  if (digits.length >= 12 && digits.startsWith("55")) {
    digits = digits.slice(2);
  }

  if (digits.length !== 10 && digits.length !== 11) return null;

  // DDD válido no Brasil: 11-99 (não existe 00-10).
  const ddd = Number(digits.slice(0, 2));
  if (!Number.isFinite(ddd) || ddd < 11 || ddd > 99) return null;

  // Celular (11 dígitos) precisa começar com 9 depois do DDD; 10 dígitos é fixo
  // e começa com 2-5. Qualquer outra coisa é digitação errada.
  if (digits.length === 11 && digits[2] !== "9") return null;
  if (digits.length === 10 && !/^[2-5]/.test(digits[2])) return null;

  return `+55${digits}`;
}

/**
 * Etapa 142 (LGPD) — telefone para log.
 *
 * Log de edge function fica retido e é lido por muita gente; o número completo do
 * motorista ou do contato do cliente não precisa estar em nenhum deles. Mantém o
 * DDI e o DDD (para achar o caso por região) e os 2 últimos dígitos (para casar
 * com o aparelho quando o motorista liga reclamando), esconde o resto.
 *
 * Entrada inválida não vira máscara falsa: devolve `null` e quem loga escreve
 * "numero invalido" em vez de fingir que existe.
 */
export function maskPhone(raw: unknown): string | null {
  const e164 = normalizePhone(raw);
  if (!e164) return null;
  // +55 (2) + DDD (2) + assinante (8 ou 9). Máscara: +55 41 9****-8888.
  const ddd = e164.slice(3, 5);
  const subscriber = e164.slice(5);
  const first = subscriber.slice(0, 1);
  const last = subscriber.slice(-4);
  const hidden = "*".repeat(Math.max(subscriber.length - 5, 0));
  return `+55 ${ddd} ${first}${hidden}-${last}`;
}

/**
 * Zapp Web V2 (regra de negocio do dono, 14/12/2026): mensagem para a equipe da
 * Promo sai no grupo de trabalho. O destino de grupo e o JID do WhatsApp
 * (`<digitos>@g.us`), que nao e telefone: `normalizePhone` o reduziria a digitos
 * soltos e o provedor entregaria em numero inexistente.
 */
export const WHATSAPP_GROUP_JID = /^\d{10,25}@g\.us$/;

export function isWhatsAppGroupJid(raw: unknown): boolean {
  return typeof raw === "string" && WHATSAPP_GROUP_JID.test(raw.trim());
}

/** Telefone utilizável? Atalho para os pontos que só precisam decidir. */
export function isDeliverablePhone(raw: unknown): boolean {
  return normalizePhone(raw) !== null;
}

/**
 * Etapa 59 (D1) — ordem de resolução do destinatário do aviso.
 *
 * `pickup_contact_phone` → `supplier_contact` (só quando `auto_notify_supplier`)
 * → telefone da parada de coleta. Devolve `null` quando nenhum candidato é
 * número válido, e o chamador marca `no_recipient`.
 *
 * A ordem importa: quem pediu a coleta é o destinatário natural, e o fornecedor
 * só entra se o pedido autorizou avisá-lo — avisar fornecedor sem autorização é
 * o tipo de erro que gera reclamação comercial, não bug de código.
 */
export function resolveGeoRecipient(order: {
  pickup_contact_phone?: unknown;
  supplier_contact?: unknown;
  auto_notify_supplier?: unknown;
  stop_contact_phone?: unknown;
}): {
  phone: string;
  source: "pickup_contact" | "supplier_contact" | "stop_contact";
} | null {
  const pickup = normalizePhone(order.pickup_contact_phone);
  if (pickup) return { phone: pickup, source: "pickup_contact" };

  if (order.auto_notify_supplier === true) {
    const supplier = normalizePhone(order.supplier_contact);
    if (supplier) return { phone: supplier, source: "supplier_contact" };
  }

  const stop = normalizePhone(order.stop_contact_phone);
  if (stop) return { phone: stop, source: "stop_contact" };

  return null;
}
