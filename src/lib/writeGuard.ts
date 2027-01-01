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

/**
 * Etapa E166: as policies de drivers, pedidos e configuracoes exigem segundo
 * fator. Quem entrou so com a senha recebe 42501 do Postgres (com a trava
 * interna da funcao) ou zero linhas (UPDATE barrado pelo `WITH CHECK` da
 * policy) — sem esta traducao a tela dizia "sem permissao" e o gestor nao
 * sabia que bastava confirmar o 2FA.
 */
export const AVISO_SEGUNDO_FATOR =
  'Sua conta tem permissao, mas esta acao exige o segundo fator (2FA). Entre de novo confirmando o codigo do autenticador. Nada foi gravado.';

/** Erro que o Postgres devolve pelo PostgREST quando a funcao exige 2FA. */
export function ehFaltaDeSegundoFator(error: unknown): boolean {
  const texto = String((error as { message?: string } | null)?.message ?? error ?? '');
  return /segundo fator|2FA/i.test(texto);
}

/** Texto do toast: explica a negacao da RLS em vez do "falhou" generico. */
export function mensagemDeErroGravacao(error: unknown, fallback: string): string {
  if (ehFaltaDeSegundoFator(error)) return AVISO_SEGUNDO_FATOR;
  return error instanceof SemPermissaoError ? error.message : fallback;
}