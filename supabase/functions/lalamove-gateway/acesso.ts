/**
 * Quem pode pedir cada acao do `lalamove-gateway`. A funcao de destino confere de novo; aqui a recusa vem antes de
 * qualquer chamada, inclusive quando houver proxy externo, que nao conhece os papeis.
 *
 * Acao fora desta tabela e recusada. A tabela lista os papeis um a um (`requireRole` nao tem hierarquia).
 */
const GERENCIA = ["admin", "manager"];

export const PAPEIS_POR_ACAO: Readonly<Record<string, readonly string[]>> = {
  // Cartoes do painel inicial
  status: [...GERENCIA, "operator", "viewer"],
  cities: [...GERENCIA, "operator", "viewer"],
  wallet: [...GERENCIA, "operator"],
  // Telas de configuracao, que ja exigem gerente
  test: GERENCIA,
  vehicles: GERENCIA,
  service_areas: GERENCIA,
  user: GERENCIA,
  wallet_flow_list: GERENCIA,
  orders: GERENCIA,
  order_get: GERENCIA,
  driver_location: GERENCIA,
  // Pede algo a Lalamove. O pedido do operador vai pela `lalamove-api`, que tem a tabela dela.
  quote: GERENCIA,
  order_create: GERENCIA,
  order_cancel: GERENCIA,
  order_priority: GERENCIA,
  v3: GERENCIA,
  uapi: GERENCIA,
  call: GERENCIA,
  // Credencial
  refresh_token: ["admin"],
  update_uapi_token: ["admin"],
  update_token: ["admin"],
  update_v3_keys: ["admin"],
};

/** Papeis aceitos, ou `null` quando a acao nao existe: quem chama recusa. */
export function papeisDaAcao(acao: string): string[] | null {
  return Object.hasOwn(PAPEIS_POR_ACAO, acao) ? [...PAPEIS_POR_ACAO[acao]] : null;
}
