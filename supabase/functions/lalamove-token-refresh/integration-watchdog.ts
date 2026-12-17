/**
 * Regras do watchdog de integracao, isoladas do worker para poderem ser testadas
 * sem banco.
 *
 * Item 560: existiam alertas para 401/502 e `ret 10007` no gateway, mas nada
 * percebia a Lalamove **parar de avisar** — se o webhook fosse desligado do lado
 * dela, os pedidos parariam de atualizar e ninguem ficaria sabendo porque nao ha
 * erro nenhum para alertar. O saldo tambem so era conferido quando chegava
 * evento de carteira: saldo baixo sem evento novo nunca virava aviso.
 */

export type SilenceReason = 'fresh' | 'silent' | 'never';

export interface WebhookSilence {
  silent: boolean;
  /** Idade do ultimo evento em minutos (1 casa decimal); null quando nao ha evento. */
  ageMinutes: number | null;
  reason: SilenceReason;
  lastReceivedAt: string | null;
}

export function evaluateWebhookSilence(
  lastReceivedAt: string | null,
  nowMs: number,
  silenceAfterMinutes: number,
): WebhookSilence {
  if (!lastReceivedAt) return { silent: true, ageMinutes: null, reason: 'never', lastReceivedAt: null };

  const receivedMs = new Date(lastReceivedAt).getTime();
  if (Number.isNaN(receivedMs)) return { silent: true, ageMinutes: null, reason: 'never', lastReceivedAt };

  const ageMinutes = Number(((nowMs - receivedMs) / 60_000).toFixed(1));
  const silent = ageMinutes > silenceAfterMinutes;
  return { silent, ageMinutes, reason: silent ? 'silent' : 'fresh', lastReceivedAt };
}

export interface WalletBalance {
  /** Saldo em fen (centavos de RMB), como o gateway devolve em `data.balance_fen`. */
  balanceFen: number | null;
  low: boolean;
}

/**
 * O payload do snapshot e `{ ret: 0, data: { balance_fen: N } }`. O webhook usa
 * `data.balance` em unidades; aceitar as duas formas evita alerta mudo quando a
 * origem muda o nome do campo. `balance` sem `_fen` e tratado como unidade
 * inteira (x100) para nao comparar escalas diferentes.
 */
export function evaluateWalletBalance(payload: unknown, lowFen: number): WalletBalance {
  const data = (payload as { data?: Record<string, unknown> } | null)?.data;
  if (!data) return { balanceFen: null, low: false };

  const fenBruto = data.balance_fen;
  if (fenBruto !== undefined && fenBruto !== null && !Number.isNaN(Number(fenBruto))) {
    const balanceFen = Number(fenBruto);
    return { balanceFen, low: balanceFen < lowFen };
  }

  const unidadeBruta = data.balance;
  if (unidadeBruta !== undefined && unidadeBruta !== null && !Number.isNaN(Number(unidadeBruta))) {
    const balanceFen = Math.round(Number(unidadeBruta) * 100);
    return { balanceFen, low: balanceFen < lowFen };
  }

  return { balanceFen: null, low: false };
}