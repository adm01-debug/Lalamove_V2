import type { Page } from '@playwright/test';

/**
 * Os tres tamanhos de tela da regressao visual de navegacao (etapa 189).
 *
 * Desktop = viewport padrao do projeto `chromium`; tablet = o mesmo do projeto
 * `Tablet` (etapa 185, `playwright.config.ts`); celular = o dos projetos mobile.
 */
export interface TelaDeReferencia {
  nome: 'desktop' | 'tablet' | 'mobile';
  viewport: { width: number; height: number };
}

export const VIEWPORT_TABLET = { width: 820, height: 1180 } as const;

export const TELAS_DE_REFERENCIA: readonly TelaDeReferencia[] = [
  { nome: 'desktop', viewport: { width: 1280, height: 900 } },
  { nome: 'tablet', viewport: VIEWPORT_TABLET },
  { nome: 'mobile', viewport: { width: 390, height: 844 } },
];

export async function aplicarTela(page: Page, tela: TelaDeReferencia): Promise<void> {
  await page.setViewportSize(tela.viewport);
}
