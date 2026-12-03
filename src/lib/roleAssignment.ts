/**
 * Etapa 136 (M-057): apoio a atribuicao de papel.
 *
 * Antes o dialogo aceitava qualquer texto como identificador de usuario (so
 * bloqueava vazio) e a lista mostrava 8 caracteres do UUID - nao havia como
 * conferir quem era quem, e um papel de administrador podia ir para a pessoa
 * errada.
 */

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `true` se o texto e um UUID valido (formato canonico). */
export function isValidUserId(value: string | null | undefined): boolean {
  return UUID_REGEX.test(String(value ?? '').trim());
}

/**
 * Valida o que o usuario digitou. Devolve a mensagem de erro em PT-BR ou `null`.
 * Mensagem vazia e "informe"; formato invalido e "UUID"; desconhecido e "nao
 * encontrado" (quando a lista de usuarios conhecidos foi carregada).
 */
export function validateUserId(value: string, knownUserIds?: string[] | null): string | null {
  const limpo = String(value ?? '').trim();
  if (!limpo) return 'Informe o ID do usuario.';
  if (!isValidUserId(limpo)) return 'O ID precisa ser um UUID (8-4-4-4-12 caracteres).';
  if (knownUserIds && knownUserIds.length > 0) {
    const alvo = limpo.toLowerCase();
    const conhecido = knownUserIds.some((id) => String(id).toLowerCase() === alvo);
    if (!conhecido) return 'Nenhum usuario com esse ID. Escolha um da lista.';
  }
  return null;
}

/** `true` se o texto e um e-mail (atribuicao por e-mail no painel de papeis). */
export function isEmail(value: string | null | undefined): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value ?? '').trim());
}

/**
 * Etapa 014: aceita UUID ou e-mail. O painel nao tem a lista de todos os
 * usuarios (auth.users nao e exposto), entao atribuir a quem nunca teve papel
 * depende de identificar a pessoa pelo e-mail.
 */
export function validateUserIdentifier(value: string, knownUserIds?: string[] | null): string | null {
  const limpo = String(value ?? '').trim();
  if (!limpo) return 'Informe o ID ou o e-mail do usuario.';
  if (isEmail(limpo)) return null;
  return validateUserId(limpo, knownUserIds);
}

/** Identificador curto para exibir ao lado do nome; UUID longo nao cabe na lista. */
export function shortUserId(userId: string | null | undefined, size = 8): string {
  const valor = String(userId ?? '');
  return valor.length > size ? `${valor.slice(0, size)}...` : valor;
}

/**
 * Sugestoes de ID: quem ja tem papel cadastrado. Nao existe diretorio de usuarios
 * acessivel pelo painel (`auth.users` nao e exposto), entao a lista serve para
 * conferir quem ja foi cadastrado e evita digitar o UUID de outra pessoa.
 */
export function knownUserIds(allUserRoles: Array<{ user_id?: string | null }> | null | undefined): string[] {
  const vistos = new Set<string>();
  for (const linha of allUserRoles ?? []) {
    const id = String(linha?.user_id ?? '').trim();
    if (id) vistos.add(id);
  }
  return [...vistos].sort((a, b) => a.localeCompare(b));
}

/** Normaliza o que veio colado (espacos, quebras de linha, maiusculas). */
export function normalizeUserId(value: string | null | undefined): string {
  return String(value ?? '').trim().toLowerCase();
}

/** Resumo curto para o texto de confirmacao da revogacao. */
export function revokeSummary(userId: string, roleLabel: string): string {
  return `Remover o acesso de ${shortUserId(userId)} como ${roleLabel}? A pessoa perde as permissoes dessa funcao imediatamente.`;
}
