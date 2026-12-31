/**
 * Telas cujo conteudo sai de dado protegido pela exigencia de segundo fator
 * (telefone nas visoes, cadastros externos). O aviso de cadastro so aparece
 * aqui: aviso em toda tela vira ruido e ninguem le.
 */
const PREFIXOS = ['/external-data', '/orders', '/live-map', '/drivers'] as const;

export function rotaDeDadoProtegido(caminho: string): boolean {
  return PREFIXOS.some((p) => caminho === p || caminho.startsWith(`${p}/`));
}
