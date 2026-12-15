/**
 * Chave do Resend: secret da edge primeiro, cofre `edge_secrets` depois.
 *
 * O secret e o caminho normal. O cofre existe para a chave poder ser cadastrada
 * pelo painel (a migration `20261231180000_edge_secrets_resend.sql` cria a
 * tabela e a RPC `edge_secret`). Devolver `null` mantem a borda honesta: sem
 * chave, o alerta responde 503 `email_service_unavailable` em vez de 500.
 */
export async function resolveResendKey(
  lerSecret: () => string | undefined,
  lerCofre: () => Promise<string | null>,
): Promise<string | null> {
  const secret = lerSecret()?.trim();
  if (secret) return secret;
  const cofre = (await lerCofre())?.trim();
  return cofre ? cofre : null;
}
