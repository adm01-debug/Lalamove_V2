import { createContext, useContext, useEffect, useMemo, useState } from 'react';

/**
 * UX-127: o estado e comparado com o valor inicial — o mesmo objeto usado por
 * `resetForm`, entao depois de limpar o formulario ele volta a dar `false`.
 * `JSON.stringify` basta porque todos os formularios guardam apenas escalares e
 * arrays de string; nenhum tem Date ou Map.
 */
export function useDirtyTracker(atual: unknown, inicial: unknown): boolean {
  return useMemo(() => JSON.stringify(atual) !== JSON.stringify(inicial), [atual, inicial]);
}

/**
 * UX-126 / UX-127: F5, fechar aba e recarregar pedem confirmacao do navegador
 * enquanto houver dado nao salvo. Trocar de tela pelo menu e outra coisa (item
 * 278): `BrowserRouter` nao bloqueia nada, entao quem confirma e a barra
 * lateral (`Sidebar`, via `useBloqueioDeSaida`).
 */
export function useGuardDeSaida(sujo: boolean): void {
  useEffect(() => {
    if (!sujo) return;
    const aoSair = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', aoSair);
    return () => window.removeEventListener('beforeunload', aoSair);
  }, [sujo]);
}

/** Item 278 / UX-125: quantas telas abertas ainda tem dado nao salvo. */
const CtxBloqueio = createContext<{
  marcar: (sujo: boolean) => void;
  aoDescartar: { current: (() => void) | null };
} | null>(null);

export interface BloqueioDeSaida {
  /** Quantas telas da arvore declararam dado nao salvo (0 = pode sair). */
  sujas: number;
  /** Seguro para chamar de dentro do efeito: so muda o registro. */
  marcar: (sujo: boolean) => void;
  /** O que fazer se o usuario decidir descartar. */
  guardarDescarte: (aoDescartar: () => void) => void;
}

/**
 * Item 278 / UX-125: a tela informa que tem alteracao pendente e registra como
 * descarta-la. Quem pergunta ao usuario e a `Sidebar`, porque `BrowserRouter`
 * nao intercepta navegacao — so o link e que pode.
 */
export function useBloqueioDeSaida(
  sujo: boolean,
  aoDescartar?: () => void,
): BloqueioDeSaida {
  const ctx = useContext(CtxBloqueio);
  const marcar = ctx?.marcar;
  const slot = ctx?.aoDescartar;
  useEffect(() => {
    if (!marcar) return;
    if (!sujo) return;
    marcar(true);
    return () => marcar(false);
  }, [sujo, marcar]);
  // Sem deps: a funcao muda a cada render e precisa ser a mais fresca na hora
  // do clique (o formulario pode ter mudado desde que ficou sujo).
  useEffect(() => {
    if (!slot) return;
    if (!sujo || !aoDescartar) {
      slot.current = null;
      return;
    }
    slot.current = aoDescartar;
    return () => { slot.current = null; };
  });
  return { sujas: 0, marcar: marcar ?? (() => {}), guardarDescarte: () => {} };
}

export { CtxBloqueio };
