import { createContext, useContext } from 'react';
import { useNavigate } from 'react-router-dom';

export interface SaidaProtegida {
  /** Navega, pedindo confirmacao antes se a tela atual tiver dado nao salvo. */
  sairPara: (destino: string) => void;
}

// Fica fora de `saida-protegida.tsx` porque aquele arquivo exporta o provide
// (componente) e o react-refresh so aceita componentes ali.
export const CtxSaida = createContext<SaidaProtegida | null>(null);

/** Fora do provider (testes, telas soltas) navega direto, sem bloquear. */
export function useSaidaProtegida(): SaidaProtegida {
  const ctx = useContext(CtxSaida);
  const navigate = useNavigate();
  return ctx ?? { sairPara: (destino: string) => navigate(destino) };
}
