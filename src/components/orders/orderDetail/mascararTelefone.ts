/** Telefone do motorista sai mascarado: a tela do pedido não precisa dele completo. */
export function mascararTelefone(telefone: string | null | undefined): string {
  const digitos = (telefone ?? '').replace(/\D/g, '');
  if (digitos.length === 0) return '—';
  if (digitos.length < 10) return '*****';
  return `+${digitos.slice(0, 2)} ${digitos.slice(2, 4)} *****-${digitos.slice(-4)}`;
}