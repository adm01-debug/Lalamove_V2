import { useEffect } from 'react';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

/**
 * UX-099 / UX-100 — acessibilidade da troca de rota.
 *
 * UX-099: o foco do teclado ficava no link que disparou a navegacao, entao o
 * proximo Tab continuava no menu antigo e o leitor de tela nao sabia que a
 * pagina mudou; o <h1> do cabecalho (Header.tsx, data-titulo-da-rota) recebe o
 * foco, sem rolar a pagina. UX-100: a troca de rota era muda para o leitor de
 * tela; cada tela anuncia '<Tela> carregada' depois de um debounce curto.
 */
export function useAcessibilidadeDeRota(
  rota: string,
  titulo: string | null | undefined,
  anunciar: (m: string) => void,
  secao?: string | null,
): void {
  // Mesma rota que define o titulo da aba (UX-067), com a secao do menu (UX-056).
  useDocumentTitle(titulo, secao);

  useEffect(() => {
    document.querySelector<HTMLElement>('h1[data-titulo-da-rota]')?.focus({ preventScroll: true });
    const nome = titulo?.trim();
    if (!nome) return;
    const id = setTimeout(() => anunciar(`${nome} carregada`), 400);
    return () => clearTimeout(id);
  }, [rota, titulo, anunciar]);
}
