import { useEffect } from 'react';

/**
 * UX-067: o titulo da aba ficava sempre no valor do index.html, porque so tres
 * paginas mexiam em `document.title` na mao. Este hook centraliza pelo titulo da
 * rota (o mesmo que o cabecalho mostra) e devolve o titulo base ao desmontar,
 * para /auth e /reset-password nao herdarem o titulo da ultima pagina interna.
 */
export const TITULO_BASE = 'Lalamove Guardian - Monitoramento de Entregas';

/**
 * UX-056: entre o titulo da tela e o nome do produto entra a secao do menu
 * ("Pedidos · Operacoes · Lalamove Guardian..."), que e o que diz ao dono em
 * qual area ele esta quando ha varias abas abertas. Secao vazia nao deixa
 * separador solto, e rota sem secao continua no formato antigo.
 */
export function formatarTituloDaAba(
  titulo: string | null | undefined,
  secao?: string | null,
): string {
  const limpo = (titulo ?? '').trim();
  const area = (secao ?? '').trim();
  if (!limpo) return TITULO_BASE;
  return area ? `${limpo} · ${area} · ${TITULO_BASE}` : `${limpo} | ${TITULO_BASE}`;
}

export function useDocumentTitle(
  titulo: string | null | undefined,
  secao?: string | null,
): void {
  useEffect(() => {
    const anterior = document.title;
    document.title = formatarTituloDaAba(titulo, secao);
    return () => {
      document.title = anterior;
    };
  }, [titulo, secao]);
}