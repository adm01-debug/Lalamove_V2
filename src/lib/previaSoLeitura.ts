// E212: na Vercel, `SUPABASE_PROJECT_REF` e um valor unico para producao, previa e
// desenvolvimento. Toda previa aponta para o banco de producao, entao uma escrita
// feita enquanto se testava uma tela mudava pedido de cliente de verdade.
//
// A trava e no codigo, sem tocar nas variaveis da Vercel: se a pagina roda numa
// previa (dominio de previa da Vercel ou host de preview) E o Supabase publicado e
// o de producao, o app abre em modo so leitura, avisa na tela e recusa gravar.

import { isPreviewHost } from './previewHosts';

/** Ref do projeto de producao. Vem por `define`; vazio quando o build nao informou. */
const REF_PRODUCAO: string =
  (import.meta.env.VITE_SUPABASE_REF_PRODUCAO__RAW as string | undefined) ?? '';

function refDeUrl(url: string | undefined): string {
  if (!url) return '';
  const achado = url.match(/^https?:\/\/([a-z0-9]+)\.supabase\.(co|in)/i);
  return achado ? achado[1].toLowerCase() : '';
}

/**
 * Host de previa da Vercel. O dominio de producao que a Vercel entrega e
 * `<projeto>.vercel.app`, com UM rotulo antes de `vercel.app`; a previa ganha o
 * hash do commit e o escopo, entao tem mais de um (`projeto-a1b2c3-team.vercel.app`).
 * Aliases proprios (`app.dominio.com`) nao terminam em `.vercel.app`.
 * `localhost` fica de fora de proposito: em casa o banco pode ser outro, e o caso
 * que importa e a previa publicada.
 */
export function ehPreviaVercel(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (!host.endsWith('.vercel.app')) return false;
  const antes = host.slice(0, host.length - '.vercel.app'.length);
  // Producao: `<projeto>.vercel.app`, um rotulo so e sem hash de commit.
  // Previa: `<projeto>-<hash>-<escopo>.vercel.app`, com o hash que a Vercel poe.
  return antes.split('.').length > 1 || /-[a-z0-9]{6,}(-|$)/.test(antes);
}

/** Le uma vez, para o cabecalho e o cliente nao decidirem diferente. */
export const PREVIA_SO_LEITURA: boolean = (() => {
  if (typeof window === 'undefined') return false;
  const ref = refDeUrl(import.meta.env.VITE_SUPABASE_URL as string | undefined);
  if (!REF_PRODUCAO || !ref || ref !== REF_PRODUCAO.toLowerCase()) return false;
  const host = window.location.hostname;
  // `isPreviewHost` tambem aceita localhost, e local nao e previa: quem desenvolve
  // em casa aponta para o proprio banco e precisa gravar.
  if (host === 'localhost' || host === '127.0.0.1') return false;
  return ehPreviaVercel(host) || isPreviewHost(host);
})();

const MENSAGEM =
  'Ambiente de prévia conectado ao banco de produção. O sistema está em modo ' +
  'somente leitura e não vai gravar nada. Para testar uma gravação, use o ' +
  'ambiente de desenvolvimento.';

/** Para a tela de aviso. `null` quando pode gravar. */
export function avisoPreviaSoLeitura(): string | null {
  return PREVIA_SO_LEITURA ? MENSAGEM : null;
}

/** true quando a escrita deve ser recusada. */
export function escritaBloqueada(): boolean {
  return PREVIA_SO_LEITURA;
}
