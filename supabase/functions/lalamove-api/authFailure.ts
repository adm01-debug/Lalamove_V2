/**
 * Etapa 28 / item 808 — erro de credencial da Lalamove nao e queda do servico.
 *
 * 401/403 = chave revogada, assinatura invalida ou token recusado. O proxy da
 * Lalamove devolve 502 quando a chave foi revogada, mas 502 tambem acontece em
 * indisponibilidade real, entao ali so conta se o corpo falar de credencial.
 * Repetir a chamada nao conserta credencial: so queima cota e esconde do
 * operador que a acao necessaria e trocar a chave.
 */

/** Texto publico: o operador precisa saber que a acao e renovar a chave. */
export const AUTH_FAILURE_LABEL =
  'Credencial da Lalamove invalida ou revogada: renove a chave e tente de novo';

export function isAuthFailureStatus(status: number, body: string): boolean {
  if (status === 401 || status === 403) return true;
  if (status === 502) {
    return /authoriz|authentic|signature|token|credential|api[\s_-]?key/i.test(body);
  }
  return false;
}