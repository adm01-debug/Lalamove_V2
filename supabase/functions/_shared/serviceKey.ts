/**
 * Reconhece a chave de servico do projeto pelo valor, nos dois formatos.
 *
 * O formato novo do Supabase (`sb_secret_...`) nao e JWT: nao ha payload com
 * `role` para ler, entao quem so olha o claim trata a chamada interna como
 * anonima. O runtime publica as chaves novas em `SUPABASE_SECRET_KEYS`
 * (objeto JSON nome -> valor).
 */
function chavesDeServico(): string[] {
  const chaves = [Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")];
  try {
    const novas = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    if (novas && typeof novas === "object") chaves.push(...Object.values(novas) as string[]);
  } catch {
    // Variavel malformada nao pode liberar nem derrubar a edge.
  }
  return chaves.filter((c): c is string => typeof c === "string" && c.length > 0);
}

/** Comparacao em tempo constante para o mesmo comprimento. */
function iguais(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function isServiceKeyToken(token: string): boolean {
  if (!token) return false;
  return chavesDeServico().some((chave) => iguais(chave, token));
}
