/**
 * Quem pode pedir cada acao da `lalamove-uapi`. A funcao fala com o banco pela chave de servico, entao
 * o papel tem de ser conferido aqui: `verify_jwt` so diz que o token e valido.
 *
 * Acao fora desta tabela e recusada. A tabela lista os papeis um a um (`requireRole` nao tem hierarquia).
 */
const GERENCIA = ["admin", "manager"];
/** Quem abre `/lalamove-operacoes` (historico, extrato, cupons e frota) e ve o saldo no painel. */
const OPERACAO = [...GERENCIA, "operator"];

export const PAPEIS_POR_ACAO: Readonly<Record<string, readonly string[]>> = {
  // Situacao da sessao: a propria acao devolve menos a quem nao e administrador.
  "status": [...OPERACAO, "viewer"],
  // Consulta das telas do operador
  "list-orders": OPERACAO,
  "download-receipt": OPERACAO,
  "wallet-balance": OPERACAO,
  "wallet-transactions": OPERACAO,
  "coupons": OPERACAO,
  "fleet-favorites": OPERACAO,
  "fleet-blocked": OPERACAO,
  // Consulta que nenhuma tela do operador faz
  "order-detail": GERENCIA,
  "order-status": GERENCIA,
  "search-orders": GERENCIA,
  "last-order": GERENCIA,
  "cancel-eligibility": GERENCIA,
  "city-info": GERENCIA,
  "price-calculate": GERENCIA,
  "user-info": GERENCIA,
  "corporate-info": GERENCIA,
  // Pede uma mudanca a Lalamove
  "cancel-order": GERENCIA,
  "favorite-driver": GERENCIA,
  "block-driver": GERENCIA,
  "rate-driver": GERENCIA,
  "exchange-coupon": GERENCIA,
  // Credencial e carga
  "set-token": ["admin"],
  "refresh-token": ["admin"],
  "v3-keys-status": ["admin"],
  "bulk-import": ["admin"],
};

/** Papeis aceitos, ou `null` quando a acao nao existe: quem chama recusa. */
export function papeisDaAcao(acao: string | null): string[] | null {
  return acao !== null && Object.hasOwn(PAPEIS_POR_ACAO, acao) ? [...PAPEIS_POR_ACAO[acao]] : null;
}

const TELEFONE_RESTRITO = "***RESTRITO***";

/** Copia a resposta trocando todo campo de telefone. Abaixo de gerente, a tela nao mostra o numero. */
export function ocultarTelefones(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.map(ocultarTelefones);
  if (!valor || typeof valor !== "object") return valor;
  return Object.fromEntries(
    Object.entries(valor).map(([chave, v]) => [
      chave,
      /phone|mobile|telefone|celular/i.test(chave) && (typeof v === "string" || typeof v === "number") && v !== ""
        ? TELEFONE_RESTRITO
        : ocultarTelefones(v),
    ]),
  );
}
