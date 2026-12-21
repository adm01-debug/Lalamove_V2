import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { CtxVoltarBloqueado } from './voltar-bloqueado-contexto';

/** Item 611 (UX-037): guarda os bloqueios ativos do Voltar (ex.: cotacao em andamento). */
export function VoltarBloqueadoProvider({ children }: { children: ReactNode }) {
  const [bloqueios, setBloqueios] = useState<Record<string, string>>({});

  const registrar = useCallback((id: string, motivo: string) => {
    setBloqueios((prev) => ({ ...prev, [id]: motivo }));
    return () => {
      setBloqueios((prev) => {
        if (!(id in prev)) return prev;
        const resto = { ...prev };
        delete resto[id];
        return resto;
      });
    };
  }, []);

  const motivo = Object.values(bloqueios)[0] ?? null;
  const bloqueado = Object.keys(bloqueios).length > 0;
  const valor = useMemo(
    () => ({ bloqueado, motivo, registrar }),
    [bloqueado, motivo, registrar],
  );

  return <CtxVoltarBloqueado.Provider value={valor}>{children}</CtxVoltarBloqueado.Provider>;
}
