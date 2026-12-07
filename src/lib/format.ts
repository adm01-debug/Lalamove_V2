/**
 * Formatadores unicos do app. Antes cada tela escrevia o seu e os valores
 * apareciam como R$ mesmo quando o pedido foi cotado em outra moeda.
 *
 * `formatFen`/`formatCents` de `uapiFormat` continuam separados: partem de
 * centavos, nao de valor decimal.
 */

export const LOCALE = 'pt-BR';
/**
 * Etapa 141: a data e sempre a da operacao, nao a do fuso da maquina de quem abre
 * a tela. Antes um operador em Manaus via o horario do pedido deslocado em 1h em
 * relacao ao painel de Sao Paulo. Ponto unico: quem formata passa por aqui.
 */
export const TIME_ZONE = 'America/Sao_Paulo';
const FALLBACK_CURRENCY = 'BRL';

/** `formatCurrency(10, 'USD')` -> `US$ 10,00`; `formatCurrency(10)` -> `R$ 10,00`. */
export function formatCurrency(value: number | null | undefined, currency?: string | null): string {
  const amount = Number(value ?? 0);
  return new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency: (currency || FALLBACK_CURRENCY).toUpperCase(),
  }).format(Number.isFinite(amount) ? amount : 0);
}

/** Aceita `Date` ou string ISO; `null`/invalida devolve o texto de vazio. */
function toDate(value: Date | string | number | null | undefined): Date | null {
  if (value === null || value === undefined) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export interface FormatDateTimeOptions {
  /** Inclui as horas (padrao: `true`, igual ao `toLocaleString('pt-BR')`). */
  comHora?: boolean;
  empty?: string;
}

/** `12/03/2026, 14:05` (comHora) ou `12/03/2026`. */
export function formatDateTime(
  value: Date | string | number | null | undefined,
  { comHora = true, empty = '—' }: FormatDateTimeOptions = {},
): string {
  const d = toDate(value);
  if (!d) return empty;
  return comHora
    ? d.toLocaleString(LOCALE, { timeZone: TIME_ZONE, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString(LOCALE, { timeZone: TIME_ZONE, day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** `12/03` — usado nos graficos de serie diaria. */
export function formatDayMonth(value: Date | string | number | null | undefined, empty = '—'): string {
  const d = toDate(value);
  if (!d) return empty;
  return d.toLocaleDateString(LOCALE, { timeZone: TIME_ZONE, day: '2-digit', month: '2-digit' });
}

/** `14:05` — hora local sem data. */
export function formatTime(value: Date | string | number | null | undefined, empty = '—'): string {
  const d = toDate(value);
  if (!d) return empty;
  return d.toLocaleTimeString(LOCALE, { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit' });
}
