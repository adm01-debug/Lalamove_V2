/**
 * Validação e normalização de telefones no padrão E.164 (Lalamove v3).
 *
 * Referência oficial: https://developers.lalamove.com/
 * Requisitos do endpoint /quotations e /orders:
 *   - `phone` deve estar em E.164 (`+` seguido de 8–15 dígitos).
 *   - Para BR: celular (9 dígitos após o DDD) ou fixo (8 dígitos) — item 553.
 *
 * A função é pura, sem side effects, e retorna sempre a mesma forma
 * canônica para o telefone quando válido.
 */

import { toHelloChamadaUrl } from '@/lib/helloWeb';
import { toZappConversaUrl } from '@/lib/zappWeb';

export type PhoneValidationResult =
  | {
      valid: true;
      e164: string;
      national: string;
      country: 'BR';
      /** Item 553: `false` = fixo (10 digitos). Tem campo em `isValidPhoneKind`. */
      isMobile: boolean;
    }
  | { valid: false; error: string; e164: null };

/**
 * Item 553 (AI-B33): a Lalamove so aceita celular, mas a empresa tem fixo e
 * precisa usa-lo como remetente. Em vez de bloquear na tela, o numero passa a
 * ser aceito e cada ponto decide: remetente/contato da coleta aceitam fixo;
 * destinatario continua exigindo celular (o SMS de status vai para ele).
 */
export type PhoneKind = 'mobile' | 'landline';

export function isValidPhoneKind(
  result: PhoneValidationResult,
  aceita: PhoneKind,
): boolean {
  if (!result.valid) return false;
  return aceita === 'landline' || result.isMobile;
}

/**
 * Normaliza um telefone brasileiro para E.164.
 *
 * Aceita formatos comuns:
 *   - "(11) 98765-4321"
 *   - "11987654321"
 *   - "+55 11 98765-4321"
 *   - "5511987654321"
 *
 * Aceita também fixo de 10 dígitos (item 553), marcado com `isMobile: false`.
 *
 * Rejeita:
 *   - Tamanho diferente de 10 (fixo) ou 11 (celular) dígitos após o DDD.
 *   - DDD inválido (< 11 ou > 99).
 *   - Celular de 11 dígitos sem o nono dígito.
 *   - Fixo cujo primeiro dígito não é 2, 3, 4 ou 5.
 */
export function validateBrazilianPhone(input: string): PhoneValidationResult {
  const raw = (input ?? '').trim();
  if (!raw) {
    return { valid: false, error: 'Telefone é obrigatório', e164: null };
  }

  // Extrai apenas dígitos, preservando o + inicial se existir.
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 0) {
    return { valid: false, error: 'Formato inválido — informe apenas números', e164: null };
  }

  // Normaliza para dígitos nacionais brasileiros (sem o 55).
  let national = digits;
  if (digits.startsWith('55') && digits.length >= 12) {
    national = digits.slice(2);
  }

  // Celular BR: 11 dígitos (DDD 2 + 9 + 8 do assinante).
  // Fixo BR: 10 dígitos (DDD 2 + 8 do assinante) — item 553.
  if (national.length !== 11 && national.length !== 10) {
    return {
      valid: false,
      error:
        'Telefone brasileiro deve conter DDD + 8 ou 9 dígitos (ex.: 11 98765-4321)',
      e164: null,
    };
  }
  const isMobile = national.length === 11;

  const ddd = Number.parseInt(national.slice(0, 2), 10);
  if (Number.isNaN(ddd) || ddd < 11 || ddd > 99) {
    return { valid: false, error: 'DDD inválido', e164: null };
  }

  // Celular: primeiro dígito do assinante é 9. Fixo: 2 a 5 (regra da Anatel).
  if (isMobile && national[2] !== '9') {
    return {
      valid: false,
      error: 'Celular precisa do nono dígito 9 após o DDD',
      e164: null,
    };
  }
  if (!isMobile && !'2345'.includes(national[2])) {
    return {
      valid: false,
      error: 'Primeiro dígito de telefone fixo deve ser 2, 3, 4 ou 5',
      e164: null,
    };
  }

  const e164 = `+55${national}`;
  // E.164: 8–15 dígitos após o +.
  if (e164.replace('+', '').length > 15) {
    return { valid: false, error: 'Número excede 15 dígitos (E.164)', e164: null };
  }

  return { valid: true, e164, national, country: 'BR', isMobile };
}

/**
 * Máscara de exibição para telefones BR: (DD) 9XXXX-XXXX.
 * Não altera o valor armazenado — apenas o texto visível ao usuário.
 */
export function maskBrazilianPhone(input: string): string {
  const digits = input.replace(/\D/g, '').replace(/^55/, '').slice(0, 11);
  if (digits.length <= 2) return digits;
  // Item 553: fixo tem 8 digitos no assinante e quebra 4-4, nao 5-4.
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

/**
 * Monta a URL que abre a conversa do número no Zapp Web V2, o atendimento da
 * empresa. Antes apontava para `https://wa.me/...`, que abre o WhatsApp
 * pessoal de quem clica — a conversa com o motorista ficava fora do sistema.
 * Garante o DDI 55 mesmo quando o número vem sem ele, e aplica E.164.
 * Retorna `null` quando o número não é um celular BR válido.
 *
 * O nome mudou de `toWhatsAppUrl` junto com o destino: a função não leva mais
 * ao WhatsApp.
 */
export function toConversaUrl(phone: string, message?: string): string | null {
  const normalized = validateBrazilianPhone(phone);
  // Item 553: o wizard passou a aceitar fixo, mas conversa no Zapp/WhatsApp
  // continua exigindo celular.
  if (!normalized.valid || !normalized.isMobile) return null;
  return toZappConversaUrl(normalized.e164, { texto: message ?? null });
}

/**
 * Monta a URL que abre a central de chamadas do Hello V3 com o número
 * preenchido. Diferente de `toConversaUrl`, aceita TELEFONE FIXO: dá para ligar
 * para um fixo, só não dá para mandar WhatsApp.
 *
 * Retorna `null` quando o número não é um telefone brasileiro válido — quem
 * chama deixa de oferecer o botão em vez de abrir link quebrado.
 */
export function toChamadaUrl(
  phone: string | null | undefined,
  opcoes: { ref?: string | null; nome?: string | null } = {},
): string | null {
  const normalized = validateBrazilianPhone(phone ?? '');
  if (!normalized.valid || !normalized.e164) return null;
  return toHelloChamadaUrl(normalized.e164, opcoes);
}
