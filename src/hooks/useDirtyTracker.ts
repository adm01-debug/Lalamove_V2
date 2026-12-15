import { createContext, useContext, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';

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

/** Item 278 / UX-125: telas abertas que ainda tem dado nao salvo. */
const CtxBloqueio = createContext<ContextoBloqueio | null>(null);

export interface ContextoBloqueio {
  marcar: (sujo: boolean) => void;
  /** Caixa mutavel: cada tela grava aqui o proprio "descartar". */
  registro: { atual: (() => void) | null };
}

export interface BloqueioDeSaida {
  /** `true` se algo na tela ainda pode se perder. */
  pendente: boolean;
  /** Descarta o que esta na tela (o mesmo "Descartar" do aviso). */
  descartar: () => void;
}

/**
 * Item 278 / UX-125 / UX-126: a tela diz que tem alteracao pendente e como
 * descarta-la. Quem pergunta ao usuario e a `Sidebar`: com `BrowserRouter`,
 * `useBlocker` nao intercepta troca de rota — so o proprio link pode.
 */
export function useBloqueioDeSaida(
  sujo: boolean,
  aoDescartar: () => void,
  destinoAoDescartar?: string,
): BloqueioDeSaida {
  const ctx = useContext(CtxBloqueio);
  const marcar = ctx?.marcar;
  const registro = ctx?.registro;
  const navigate = useNavigate();

  useEffect(() => {
    if (!sujo || !marcar) return;
    marcar(true);
    // Desmarcar no cleanup: a tela deixou de estar suja (salvou, resetou) ou
    // desmontou. Sem isso o contador do provider so cresceria.
    return () => marcar(false);
  }, [sujo, marcar]);

  // Sem lista de dependencias de proposito: o formulario pode ter mudado desde
  // que ficou sujo e o clique tem que descartar o que esta na tela agora.
  // Sem cleanup: trocar de tela desmonta esta tela antes da confirmacao
  // resolver, e limpar a ref aqui deixaria o aviso sem o que descartar.
  useEffect(() => {
    console.log('REG', sujo, Boolean(registro));
    if (!registro) return;
    console.log('SET', sujo);
    // eslint-disable-next-line react-hooks/immutability -- `registro` e uma ref do provider, nao estado
    registro.atual = sujo
      ? () => {
        aoDescartar();
        if (destinoAoDescartar) navigate(destinoAoDescartar);
      }
      : null;
  });

  return {
    pendente: sujo,
    descartar: () => {
      aoDescartar();
      if (destinoAoDescartar) navigate(destinoAoDescartar);
    },
  };
}

export { CtxBloqueio };
