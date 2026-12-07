// Etapa 105: fonte única dos hosts de preview/editor. Antes a mesma lista existia
// duas vezes — em `public/sw.js` (que decide se o service worker pode rodar) e em
// `src/hooks/useServiceWorker.ts` (que desregistra o worker no ambiente de preview).
// Duas cópias divergem: um host novo entrava em uma e não na outra, e o preview
// ficava servindo chunk velho. O SW recebe esta lista por `define` no build.

/** Hosts exatos de preview/editor (comparação case-insensitive). */
export const PREVIEW_HOSTS_EXATOS = [
  'lovableproject.com',
  'lovableproject-dev.com',
  'beta.lovable.dev',
] as const;

/** Sufixos de preview: `preview--abc.lovable.dev`, `x.lovableproject.com`, ... */
export const PREVIEW_HOSTS_SUFIXOS = [
  '.lovableproject.com',
  '.lovableproject-dev.com',
  '.beta.lovable.dev',
] as const;

export const PREVIEW_HOSTS_PREFIXOS = ["id-preview--", "preview--"] as const;

/** true para localhost/127.0.0.1 e para qualquer host de preview/editor. */
export function isPreviewHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (host === "localhost" || host === "127.0.0.1") return true;
  if ((PREVIEW_HOSTS_EXATOS as readonly string[]).includes(host)) return true;
  if (PREVIEW_HOSTS_SUFIXOS.some((sufixo) => host.endsWith(sufixo))) return true;
  return PREVIEW_HOSTS_PREFIXOS.some((prefixo) => host.startsWith(prefixo));
}
