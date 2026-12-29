/**
 * Quem pode pedir cada acao da `lalamove-api`. A funcao fala com o banco pela chave de servico, entao o papel tem de
 * ser conferido aqui.
 *
 * Quem pode mais faz tudo o que pode menos. `requireRole` nao tem hierarquia, por isso cada lista traz todos os papeis.
 * Acao fora desta tabela e recusada.
 */
const ADMINISTRADOR = ["admin"];
const GERENTE = [...ADMINISTRADOR, "manager"];
const OPERADOR = [...GERENTE, "operator"];
const LEITOR = [...OPERADOR, "viewer"];

export const PAPEIS_POR_ACAO: Readonly<Record<string, readonly string[]>> = {
  // Consulta
  cities: LEITOR,
  "get-order": LEITOR,
  "fetch-order": LEITOR,
  "user-info": LEITOR,
  "city-info": LEITOR,
  "get-driver": LEITOR,
  // Pedido do dia a dia
  quotation: OPERADOR,
  "comparar-cotacao": OPERADOR,
  order: OPERADOR,
  cancel: OPERADOR,
  "edit-order": OPERADOR,
  "corrida-solicitada": OPERADOR,
  // Custo extra, troca de motorista e carga
  "change-driver": GERENTE,
  "priority-fee": GERENTE,
  "fetch-orders-bulk": GERENTE,
  sync: GERENTE,
  // Configuracao da conta
  "set-webhook": ADMINISTRADOR,
  "webhook-selftest": ADMINISTRADOR,
};

/** Quem ve telefone por inteiro. */
export const VE_TELEFONE = GERENTE;

/** Papeis aceitos, ou `null` quando a acao nao existe: quem chama recusa. */
export function papeisDaAcao(acao: string): string[] | null {
  return Object.hasOwn(PAPEIS_POR_ACAO, acao) ? [...PAPEIS_POR_ACAO[acao]] : null;
}
