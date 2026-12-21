/**
 * Item 195 - diagnostico de clock skew no HMAC v3 da Lalamove.
 *
 * A assinatura inclui o horario local em milissegundos (`_shared/lalamove/signature.ts`). Se o
 * relogio da edge estiver fora da janela aceita pela Lalamove, a API responde
 * 401/403 como se a chave estivesse invalida — e o operador troca a credencial
 * sem resolver nada. O header HTTP `Date` da resposta (precisao de 1 s) da a
 * diferenca contra o relogio local, suficiente para separar as duas causas.
 */

/** Acima de 30 s a diferenca ja explica uma recusa de HMAC. */
export const CLOCK_SKEW_LIMITE_MS = 30_000;

export interface ClockSkew {
  /** Positivo: relogio local adiantado em relacao ao da Lalamove. */
  skewMs: number;
  direcao: 'adiantado' | 'atrasado';
  acimaDoLimite: boolean;
}

/**
 * Compara o relogio local com o `Date` da resposta. Devolve `null` quando o
 * header nao existe ou nao e uma data valida — sem prova, nao alerta.
 */
export function medirClockSkew(
  dateHeader: string | null | undefined,
  agoraLocalMs: number,
): ClockSkew | null {
  if (!dateHeader) return null;
  const servidorMs = Date.parse(dateHeader);
  if (!Number.isFinite(servidorMs)) return null;
  const skewMs = Math.round(agoraLocalMs - servidorMs);
  return {
    skewMs,
    direcao: skewMs >= 0 ? 'adiantado' : 'atrasado',
    acimaDoLimite: Math.abs(skewMs) > CLOCK_SKEW_LIMITE_MS,
  };
}

/** Texto para o alerta: diz a direcao e o que fazer antes de trocar a chave. */
export function descreverClockSkew(skew: ClockSkew): string {
  const segundos = Math.round(Math.abs(skew.skewMs) / 1000);
  const lado = skew.direcao === 'adiantado' ? 'adiantado' : 'atrasado';
  return `O relogio do servidor esta ${segundos} s ${lado} em relacao a Lalamove (HTTP Date). Assinatura HMAC com horario fora da janela e recusada como credencial invalida: sincronize o relogio (NTP) antes de renovar a chave.`;
}
