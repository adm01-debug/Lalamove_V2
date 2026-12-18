import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import {
  MAX_HISTORICO,
  NavigationHistoryContext,
  OverlayStackContext,
  type NavigationHistory,
  type OverlayStack,
} from '@/hooks/navegacao';
import { trackNavigation } from '@/services/navigationTelemetry';

/** UX-013: a pilha sobrevive a recarga da pagina dentro da aba (F5). */
const CHAVE_HISTORICO = 'lalamove:navegacao:historico';

function lerHistoricoSalvo(navegacaoAtual: string): string[] {
  try {
    const salvo: unknown = JSON.parse(window.sessionStorage.getItem(CHAVE_HISTORICO) ?? '[]');
    if (!Array.isArray(salvo)) return [];
    const entradas = salvo.filter((entrada): entrada is string => typeof entrada === 'string');
    // So vale quando a ultima entrada e a tela atual: e recarga, nao navegacao nova.
    return entradas.at(-1) === navegacaoAtual ? entradas.slice(-MAX_HISTORICO) : [];
  } catch {
    return [];
  }
}

export function NavigationHistoryProvider({ children }: { children: ReactNode }) {
  // UX-034: empilha a URL inteira (caminho + filtros), senao o Voltar devolvia a
  // tela sem os filtros que o dono tinha aplicado. `navegacao.ts` recorta o
  // caminho de cada entrada pela chave de rota para comparar hierarquia.
  const { pathname, search } = useLocation();
  const navegacao = `${pathname}${search}`;
  const navigationType = useNavigationType();
  const [historico, setHistorico] = useState<string[]>(() => lerHistoricoSalvo(navegacao));

  useEffect(() => {
    try {
      window.sessionStorage.setItem(CHAVE_HISTORICO, JSON.stringify(historico));
    } catch {
      // navegador em modo privado/quota cheia: historico so na memoria.
    }
  }, [historico]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHistorico((atual) => {
      let base = atual;
      // POP = botao Voltar/Avancar do navegador: desfaz a ultima entrada antes de
      // empilhar o destino, senao a pilha cresceria andando para tras.
      // REPLACE troca a tela atual sem criar nivel novo.
      if (base[base.length - 1] === navegacao) return base;
      if (navigationType === 'POP' && base.length > 1) base = base.slice(0, -1);
      if (navigationType === 'REPLACE' && base.length > 0) base = base.slice(0, -1);
      return [...base, navegacao].slice(-MAX_HISTORICO);
    });
  }, [navegacao, navigationType]);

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
    // Etapa 166: quantos overlays a tela abriu — e se o usuario nunca os fechou
    // (a tela desmontou com o modal aberto).
    trackNavigation({ event: 'overlay_open' });
    return () => {
      setPilha((atual) => atual.filter((o) => o.id !== id));
      trackNavigation({ event: 'overlay_close' });
    };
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
