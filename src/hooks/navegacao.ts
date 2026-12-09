import { createContext, useContext, useEffect, useRef } from 'react';

/**
 * UX-012 / UX-021: estado de navegacao do app, e UX-028: pilha de overlays.
 *
 * A heuristica anterior era `window.history.length` (back-button.tsx:30 e
 * MobileBottomNav.tsx:143), que conta a sessao inteira do navegador: abrir
 * `/orders` direto numa aba nova ja dava length 2, entao o Voltar saia do
 * sistema em vez de subir a hierarquia.
 */
export const MAX_HISTORICO = 20;

export type NavigationHistory = [previous: string | null, historico: string[]];

export const HISTORICO_VAZIO: NavigationHistory = [null, []];

export const NavigationHistoryContext = createContext<NavigationHistory>(HISTORICO_VAZIO);

export function useNavigationHistory(): NavigationHistory {
  return useContext(NavigationHistoryContext);
}

/**
 * UX-028: registro central de overlays abertos, para o Voltar fechar o modal do
 * topo antes de navegar (antes navegava por baixo do overlay).
 *
 * POP (botao Voltar do navegador) nao e interceptado: exigiria um pushState por
 * overlay e o risco de loop de historico e maior que o ganho. Esc ja e tratado
 * pelo Radix nos componentes base de Dialog/Drawer/Sheet.
 */
export interface OverlayStack {
  /** Fecha o overlay do topo; false quando nao ha nenhum aberto. */
  fecharTopo: () => boolean;
  /** Registra um overlay aberto; o retorno desregistra. */
  registrar: (fechar: () => void) => () => void;
}

export const OVERLAY_VAZIO: OverlayStack = { fecharTopo: () => false, registrar: () => () => {} };

export const OverlayStackContext = createContext<OverlayStack>(OVERLAY_VAZIO);

export function useOverlayStack(): OverlayStack {
  return useContext(OverlayStackContext);
}

/**
 * UX-028: quem abre overlay avisa a pilha central; o Voltar fecha antes de navegar.
 * `fechar` pode mudar a cada render sem re-registrar (guardado em ref), o que evita
 * que um `onOpenChange` inline derrube o registro a cada tecla digitada no overlay.
 */
export function useOverlayRegistrado(aberto: boolean, fechar: () => void): void {
  const { registrar } = useOverlayStack();
  const fecharRef = useRef(fechar);

  useEffect(() => {
    fecharRef.current = fechar;
  }, [fechar]);

  useEffect(() => {
    if (!aberto) return undefined;
    return registrar(() => fecharRef.current());
  }, [aberto, registrar]);
}
