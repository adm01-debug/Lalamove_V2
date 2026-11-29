import { TZDate } from '@date-fns/tz';
import { format } from 'date-fns';

/** Fuso da operação. `created_at` chega do banco em UTC. */
export const OPERATION_TIME_ZONE = 'America/Sao_Paulo';

/**
 * Chave `yyyy-MM-dd` do dia **local** da operação.
 *
 * O banco grava `created_at` em UTC. Cortar a string ISO (`slice(0,10)` ou
 * `startsWith`) agrupa por dia UTC, então um pedido às 22h de segunda (01h de
 * terça em UTC) cai na terça. O eixo dos gráficos é rotulado em dia local, o
 * que desloca as barras em um dia.
 */
export function localDayKey(value: Date | string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  // TZDate tem overloads separados para Date e string; a uniao nao casa.
  const tzDate =
    value instanceof Date
      ? TZDate.tz(OPERATION_TIME_ZONE, value)
      : TZDate.tz(OPERATION_TIME_ZONE, value);
  return format(tzDate, 'yyyy-MM-dd');
}

/**
 * Rótulo curto de um dia (`yyyy-MM-dd`) sem passar por `new Date()`, que
 * interpreta a string como meia-noite UTC e imprime o dia anterior em pt-BR.
 */
export function localDayLabel(dayKey: string): string {
  const [year, month, day] = dayKey.split('-').map(Number);
  if (!year || !month || !day) return dayKey;
  return format(new Date(year, month - 1, day), 'dd/MM');
}