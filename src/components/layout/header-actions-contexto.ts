import { createContext, useContext, useEffect, useId } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { ButtonProps } from '@/components/ui/button';

/**
 * Item 633 (UX-081): acao que uma tela registra para aparecer no canto
 * superior direito do cabecalho, sempre no mesmo lugar.
 */
export interface HeaderAction {
  label: string;
  icon?: LucideIcon;
  onClick: () => void;
  variant?: ButtonProps['variant'];
  disabled?: boolean;
  carregando?: boolean;
  /** Rótulo do aria-label quando o texto visivel e so o icone. */
  ariaLabel?: string;
}

export interface HeaderActionsApi {
  registrar: (id: string, acoes: HeaderAction[]) => void;
  atualizar: (id: string, acoes: HeaderAction[]) => void;
  remover: (id: string) => void;
}

/** API separada da lista: a pagina nao re-renderiza quando o Header atualiza. */
export const HeaderActionsApiContext = createContext<HeaderActionsApi | null>(null);
export const HeaderActionsListaContext = createContext<HeaderAction[]>([]);

/**
 * Registra botoes no cabecalho do AppLayout sem prop drilling.
 * Limpa no unmount e atualiza quando o conteudo muda. Fora do AppLayout
 * (ex.: testes isolados) vira no-op.
 */
export function useHeaderActions(acoes: HeaderAction[]): void {
  const api = useContext(HeaderActionsApiContext);
  const id = useId();

  useEffect(() => {
    if (!api) return;
    api.registrar(id, acoes);
    return () => api.remover(id);
    // `acoes` nao entra: refazer o registro mudaria a ordem das telas; a
    // atualizacao do conteudo fica no efeito abaixo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, id]);

  useEffect(() => {
    if (api) api.atualizar(id, acoes);
  }, [api, id, acoes]);
}

export function useHeaderActionsLista(): HeaderAction[] {
  return useContext(HeaderActionsListaContext);
}
