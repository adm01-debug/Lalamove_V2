/**
 * Item 856 da auditoria de 14/12: quando a RLS nega um UPDATE/DELETE o
 * Supabase responde `error: null` e ZERO linhas. Sem checar as linhas a tela
 * mostra "sucesso" e o banco continua igual — o operador acha que bloqueou um
 * motorista ou excluiu um incidente e nada aconteceu.
 *
 * Regra: toda mutacao que pode ser negada por politica pede `.select('id')` e
 * passa as linhas por `exigirLinhasGravadas`.
 */
export class SemPermissaoError extends Error {
  readonly acao: string;

  constructor(acao: string) {
    super(`Sua conta nao tem permissao para ${acao}. Nada foi gravado.`);
    this.name = 'SemPermissaoError';
    this.acao = acao;
  }
}

/** Lanca `SemPermissaoError` quando a mutacao nao devolveu nenhuma linha. */
export function exigirLinhasGravadas(linhas: unknown[] | null | undefined, acao: string): void {
  if (!linhas || linhas.length === 0) {
    throw new SemPermissaoError(acao);
  }
}

/** Texto do toast: explica a negacao da RLS em vez do "falhou" generico. */
export function mensagemDeErroGravacao(error: unknown, fallback: string): string {
  return error instanceof SemPermissaoError ? error.message : fallback;
}