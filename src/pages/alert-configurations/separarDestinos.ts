import { normalizeGroupJid } from '../../../supabase/functions/_shared/phone';

/**
 * O campo rápido "WhatsApp (números ou grupo)" aceita os dois tipos na mesma
 * lista: entrada com `@` é grupo de trabalho (JID `@g.us`) e vai para
 * `zapp_group_jids`; o resto continua em `whatsapp_numbers`. Só entrada com `@`
 * vira grupo — número com DDI também é longo, e adivinhar pelo tamanho
 * transformaria telefone em grupo.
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
    if (!item.includes('@')) {
      numeros.push(item);
      continue;
    }
    const jid = normalizeGroupJid(item);
    if (jid) grupos.push(jid);
    else invalidos.push(item);
  }
  return { numeros, grupos, invalidos };
}
