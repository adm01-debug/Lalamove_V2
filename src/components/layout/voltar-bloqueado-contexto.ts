import { createContext, useContext, useEffect, useId } from 'react';

/**
 * Item 611 (UX-037): telas com operacao em andamento (ex.: cotacao/criacao de
 * pedido) bloqueiam o Voltar global para o usuario nao sair no meio da acao.
 */
export interface ContextoVoltarBloqueado {
  bloqueado: boolean;
  motivo: string | null;
  /** Registra um bloqueio e devolve a funcao que libera. */
  registrar: (id: string, motivo: string) => () => void;
}

const PADRAO: ContextoVoltarBloqueado = {
  bloqueado: false,
  motivo: null,
  registrar: () => () => {},
};

export const CtxVoltarBloqueado = createContext<ContextoVoltarBloqueado>(PADRAO);

export function useVoltarBloqueado(): { bloqueado: boolean; motivo: string | null } {
  const { bloqueado, motivo } = useContext(CtxVoltarBloqueado);
  return { bloqueado, motivo };
}

/** Bloqueia o Voltar enquanto `bloqueado` for verdadeiro. Fora do provider e no-op. */
export function useBloquearVoltar(
  bloqueado: boolean,
  motivo = 'Aguarde a operacao terminar para voltar',
): void {
  const { registrar } = useContext(CtxVoltarBloqueado);
  const id = useId();
  useEffect(() => {
    if (!bloqueado) return undefined;
    return registrar(id, motivo);
  }, [bloqueado, motivo, id, registrar]);
}
