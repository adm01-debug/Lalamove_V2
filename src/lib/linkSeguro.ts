/** E167 — só o que as telas que carregam sempre usam; o resto fica em `saidaSegura`, fora do pacote inicial. */

const PARAMETROS_DE_TELA = ['aba', 'periodo', 'page', 'size'];

/** Link da tela sem busca nem outro parâmetro que receba texto digitado. */
export function linkSemTextoDigitado(href: string): string {
  const url = new URL(href);
  const params = new URLSearchParams();
  for (const chave of PARAMETROS_DE_TELA) {
    const valor = url.searchParams.get(chave);
    if (valor && /^[a-z0-9-]{1,32}$/.test(valor)) params.set(chave, valor);
  }
  const query = params.toString();
  return `${url.origin}${url.pathname}${query ? `?${query}` : ''}`;
}

/** Linha de pilha: termina em arquivo:linha:coluna, ou é só o nome do componente. */
const ARQUIVO_E_POSICAO = /[/.][^\s]*:\d+:\d+\)?$/;
const SO_COMPONENTE = /^at [\w$.<>]+$/;

/** Relatório de erro para copiar: sem a mensagem (pode repetir o que foi digitado), só os pontos do código. */
export function pilhaSemMensagem(pilha?: string | null): string {
  return (pilha ?? '')
    .split('\n')
    .filter((linha) => {
      const l = linha.trim();
      return SO_COMPONENTE.test(l) || (ARQUIVO_E_POSICAO.test(l) && (l.startsWith('at ') || l.includes('@')));
    })
    .join('\n')
    .replace(/\?[^:\s)]*(?=:\d+:\d+)/g, '');
}
