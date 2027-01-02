import { normalizeGroupJid, normalizePhone } from '../../../supabase/functions/_shared/phone';

const MAX_DIGITOS_TELEFONE = 15;

/**
 * O campo rápido "WhatsApp (números ou grupo)" aceita os dois tipos na mesma
 * lista: entrada com `@` é grupo de trabalho (JID `@g.us`) e vai para
 * `zapp_group_jids`; o resto continua em `whatsapp_numbers`. Sem `@`, só vira
 * grupo o que tem mais de 15 dígitos: é o limite de um telefone (E.164), então
 * não há telefone que caia aqui por engano. O que não é nem um nem outro volta
 * em `invalidos` — salvo como estava, o alerta nunca chegava a ninguém.
 */
export function separarDestinos(entrada: string): {
  numeros: string[];
  grupos: string[];
  invalidos: string[];
} {
  const numeros: string[] = [];
  const grupos: string[] = [];
  const invalidos: string[] = [];
  for (const item of entrada
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)) {
    if (!item.includes('@') && item.replace(/\D/g, '').length <= MAX_DIGITOS_TELEFONE) {
      if (normalizePhone(item)) numeros.push(item);
      else invalidos.push(item);
      continue;
    }
    const jid = normalizeGroupJid(item);
    if (jid) grupos.push(jid);
    else invalidos.push(item);
  }
  return { numeros, grupos, invalidos };
}
