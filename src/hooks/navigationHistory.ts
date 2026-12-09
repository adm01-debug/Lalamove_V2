import { createContext, useContext } from 'react';
import { rotaPorPath } from '@/routes/route-config';

/**
 * UX-012 / UX-021: pilha propria de rotas do app.
 *
 * A heuristica anterior era `window.history.length > 2` (back-button.tsx:30) e
 * `> 1` (MobileBottomNav.tsx:143). `history.length` conta a sessao inteira do
 * navegador, nao a navegacao dentro do app: abrir `/orders` direto numa aba nova
 * ja da length 2, entao o Voltar voltava para fora do sistema em vez de subir a
 * hierarquia.
 */
export const MAX_HISTORICO = 20;

export interface NavigationHistory {
  historico: string[];
  /** Rota anterior dentro do app, se houver. */
  previous: string | null;
  canGoBack: boolean;
}

export const HISTORICO_VAZIO: NavigationHistory = { historico: [], previous: null, canGoBack: false };

export const NavigationHistoryContext = createContext<NavigationHistory>(HISTORICO_VAZIO);

export function useNavigationHistory(): NavigationHistory {
  return useContext(NavigationHistoryContext);
}

/**
 * U1 (registrada em docs/auditorias/PENDENCIAS_DOCS_X_REALIDADE_2026-12-05.md):
 * o Voltar sobe a hierarquia declarada no route-config; sem pai, volta para a
 * rota anterior do app; sem anterior, vai para o inicio. Nunca `navigate(-1)`
 * cego, que sai do sistema quando a tela foi aberta por link direto.
 */
export function destinoDeVoltar(pathname: string, previous: string | null): string {
  const pai = rotaPorPath(pathname)?.parent;
  if (pai) return pai;
  if (previous && previous !== pathname) return previous;
  return '/';
}