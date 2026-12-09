import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import {
  MAX_HISTORICO,
  NavigationHistoryContext,
  OverlayStackContext,
  type NavigationHistory,
  type OverlayStack,
} from '@/hooks/navegacao';

export function NavigationHistoryProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  const [historico, setHistorico] = useState<string[]>([]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHistorico((atual) => {
      let base = atual;
      // POP = botao Voltar/Avancar do navegador: desfaz a ultima entrada antes de
      // empilhar o destino, senao a pilha cresceria andando para tras.
      // REPLACE troca a tela atual sem criar nivel novo.
      if (base[base.length - 1] === pathname) return base;
      if (navigationType === 'POP' && base.length > 1) base = base.slice(0, -1);
      if (navigationType === 'REPLACE' && base.length > 0) base = base.slice(0, -1);
      return [...base, pathname].slice(-MAX_HISTORICO);
    });
  }, [pathname, navigationType]);

  const value = useMemo<NavigationHistory>(
    () => (historico.length > 1 ? [historico[historico.length - 2], historico] : [null, historico]),
    [historico],
  );

  return <NavigationHistoryContext.Provider value={value}>{children}</NavigationHistoryContext.Provider>;
}

interface OverlayRegistrado {
  id: number;
  fechar: () => void;
}

export function OverlayStackProvider({ children }: { children: ReactNode }) {
  const [pilha, setPilha] = useState<OverlayRegistrado[]>([]);
  const proximoId = useRef(0);
  const pilhaRef = useRef(pilha);

  useEffect(() => {
    pilhaRef.current = pilha;
  }, [pilha]);

  // Identidade estavel: um `registrar` que muda a cada overlay aberto faz o efeito
  // de `useOverlayRegistrado` re-registrar sem parar (abre -> notifica -> desregistra).
  const registrar = useCallback((fechar: () => void) => {
    proximoId.current += 1;
    const id = proximoId.current;
    setPilha((atual) => [...atual, { id, fechar }]);
    return () => setPilha((atual) => atual.filter((o) => o.id !== id));
  }, []);

  const fecharTopo = useCallback(() => {
    const topo = pilhaRef.current.at(-1);
    if (!topo) return false;
    topo.fechar();
    return true;
  }, []);

  const value = useMemo<OverlayStack>(() => ({ fecharTopo, registrar }), [fecharTopo, registrar]);

  return <OverlayStackContext.Provider value={value}>{children}</OverlayStackContext.Provider>;
}
