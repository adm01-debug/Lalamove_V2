import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import {
  HISTORICO_VAZIO,
  MAX_HISTORICO,
  NavigationHistoryContext,
  type NavigationHistory,
} from '@/hooks/navigationHistory';

export function NavigationHistoryProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigationType = useNavigationType();
  const [historico, setHistorico] = useState<string[]>([]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHistorico((atual) => {
      let base = atual;
      // POP = botao Voltar/Avancar do navegador: desfaz a ultima entrada antes de
      // empilhar o destino, senao a pilha cresceria andando para tras.
      if (navigationType === 'POP' && base.length > 1) base = base.slice(0, -1);
      // REPLACE troca a tela atual sem criar nivel novo.
      if (navigationType === 'REPLACE' && base.length > 0) base = base.slice(0, -1);
      if (base[base.length - 1] === location.pathname) return base;
      return [...base, location.pathname].slice(-MAX_HISTORICO);
    });
  }, [location.pathname, navigationType]);

  const value = useMemo<NavigationHistory>(() => {
    const anterior = historico.length > 1 ? historico[historico.length - 2] : null;
    return { ...HISTORICO_VAZIO, historico, previous: anterior, canGoBack: anterior !== null };
  }, [historico]);

  return <NavigationHistoryContext.Provider value={value}>{children}</NavigationHistoryContext.Provider>;
}