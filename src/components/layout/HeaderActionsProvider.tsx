import { useCallback, useMemo, useState, type ReactNode } from 'react';
import {
  HeaderActionsApiContext,
  HeaderActionsListaContext,
  type HeaderAction,
  type HeaderActionsApi,
} from './header-actions-contexto';

interface Entrada {
  id: string;
  acoes: HeaderAction[];
}

export function HeaderActionsProvider({ children }: { children: ReactNode }) {
  const [entradas, setEntradas] = useState<Entrada[]>([]);

  const registrar = useCallback((id: string, acoes: HeaderAction[]) => {
    setEntradas((atuais) => (atuais.some((e) => e.id === id) ? atuais : [...atuais, { id, acoes }]));
  }, []);

  const atualizar = useCallback((id: string, acoes: HeaderAction[]) => {
    setEntradas((atuais) => {
      const indice = atuais.findIndex((e) => e.id === id);
      if (indice < 0) return atuais;
      if (mesmasAcoes(atuais[indice].acoes, acoes)) return atuais;
      const proximas = atuais.slice();
      proximas[indice] = { id, acoes };
      return proximas;
    });
  }, []);

  const remover = useCallback((id: string) => {
    setEntradas((atuais) => (atuais.some((e) => e.id === id) ? atuais.filter((e) => e.id !== id) : atuais));
  }, []);

  const api = useMemo<HeaderActionsApi>(
    () => ({ registrar, atualizar, remover }),
    [registrar, atualizar, remover],
  );
  const lista = useMemo(() => entradas.flatMap((e) => e.acoes), [entradas]);

  return (
    <HeaderActionsApiContext.Provider value={api}>
      <HeaderActionsListaContext.Provider value={lista}>{children}</HeaderActionsListaContext.Provider>
    </HeaderActionsApiContext.Provider>
  );
}

function mesmasAcoes(a: HeaderAction[], b: HeaderAction[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((acao, i) => {
    const outra = b[i];
    return (
      acao.label === outra.label &&
      acao.onClick === outra.onClick &&
      acao.icon === outra.icon &&
      acao.variant === outra.variant &&
      acao.disabled === outra.disabled &&
      acao.carregando === outra.carregando &&
      acao.ariaLabel === outra.ariaLabel
    );
  });
}
