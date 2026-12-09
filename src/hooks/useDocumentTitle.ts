import { useEffect } from 'react';

/**
 * UX-067: o titulo da aba ficava sempre no valor do index.html, porque so tres
 * paginas mexiam em `document.title` na mao. Este hook centraliza pelo titulo da
 * rota (o mesmo que o cabecalho mostra) e devolve o titulo base ao desmontar,
 * para /auth e /reset-password nao herdarem o titulo da ultima pagina interna.
 */
export const TITULO_BASE = 'Lalamove Guardian - Monitoramento de Entregas';

export function formatarTituloDaAba(titulo: string | null | undefined): string {
  const limpo = (titulo ?? '').trim();
  return limpo ? `${limpo} | ${TITULO_BASE}` : TITULO_BASE;
}

export function useDocumentTitle(titulo: string | null | undefined): void {
  useEffect(() => {
    const anterior = document.title;
    document.title = formatarTituloDaAba(titulo);
    return () => {
      document.title = anterior;
    };
  }, [titulo]);
}