/**
 * UX-133: atalhos da fila de aprovacao. A ajuda de teclado (KeyboardShortcutsHelp)
 * prometia `a`, `x`, `j` e `k` na categoria "Aprovacoes" e nenhum handler os
 * tratava. A decisao de qual acao a tecla significa fica aqui, para o teste nao
 * precisar montar a pagina inteira.
 */

export type AcaoDaFila = 'aprovar' | 'rejeitar' | 'proximo' | 'anterior';

const TECLAS: Record<string, AcaoDaFila> = {
  a: 'aprovar',
  x: 'rejeitar',
  j: 'proximo',
  k: 'anterior',
};

/** Campo de texto, textarea, select ou contenteditable: a tecla e do usuario. */
export function alvoAceitaTexto(alvo: EventTarget | null): boolean {
  const el = alvo as HTMLElement | null;
  if (!el || !el.tagName) return false;
  const tag = el.tagName.toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
  return el.isContentEditable === true;
}

export interface ContextoTeclaFila {
  tecla: string;
  alvo: EventTarget | null;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
}

/** Acao pedida pela tecla, ou `null` quando a tecla nao e da fila. */
export function decidirAtalhoFila({
  tecla,
  alvo,
  ctrlKey = false,
  metaKey = false,
  altKey = false,
}: ContextoTeclaFila): AcaoDaFila | null {
  if (ctrlKey || metaKey || altKey) return null;
  if (alvoAceitaTexto(alvo)) return null;
  return TECLAS[tecla.toLowerCase()] ?? null;
}

/**
 * Id do item que passa a ocupar o foco depois de `passos` (positivo desce,
 * negativo sobe). Sem item em foco, `j` cai no primeiro e `k` no ultimo.
 */
export function vizinhoNaFila<T extends { id: string }>(
  itens: readonly T[],
  focoId: string,
  passos: number,
): string | null {
  if (itens.length === 0) return null;
  const indiceAtual = itens.findIndex((item) => item.id === focoId);
  if (indiceAtual < 0) return itens[passos < 0 ? itens.length - 1 : 0]?.id ?? null;
  const destino = Math.min(itens.length - 1, Math.max(0, indiceAtual + passos));
  return itens[destino]?.id ?? null;
}
