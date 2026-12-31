/**
 * Telefone de cliente e de motorista vem das visoes `drivers_safe_view` e
 * `*_operator_view`: inteiro para quem pode ver e com este texto no lugar para
 * os demais papeis.
 */
export const TELEFONE_RESTRITO = '***RESTRITO***';

export function ehTelefoneRestrito(telefone: string | null | undefined): boolean {
  return telefone === TELEFONE_RESTRITO;
}

/** O que a tela mostra quando a consulta do telefone falha. */
export const TELEFONE_INDISPONIVEL = 'indisponível';

/**
 * Colunas em que a busca de motorista procura. Telefone so entra quando o termo tem
 * numero: com o texto mascarado, procurar "Rita" acharia todos os motoristas.
 */
export function colunasDaBuscaDeMotorista(termo: string): string[] {
  return /\d/.test(termo) ? ['name', 'phone', 'vehicle_plate'] : ['name', 'vehicle_plate'];
}
