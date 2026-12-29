/**
 * A migration e aplicada a mao, depois do merge: ate la a funcao nao existe no
 * banco (PGRST202 no PostgREST, 42883 no Postgres) e a tela segue pelo caminho
 * antigo. Qualquer outro erro continua sendo erro.
 */
export function rpcAusente(error: { code?: string } | null): boolean {
  return error?.code === 'PGRST202' || error?.code === '42883';
}
