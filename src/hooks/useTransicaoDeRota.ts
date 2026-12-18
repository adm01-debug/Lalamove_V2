import { useCallback, useEffect, useRef } from 'react';
import { useLocation, useNavigate, type NavigateOptions, type To } from 'react-router-dom';
import { deveAnimarTrocaDeRota } from '@/lib/reducedMotion';
import { useNavV2Ativa } from '@/hooks/navV2Contexto';

/** Tempo maximo de espera pela pintura da rota nova antes de liberar o navegador. */
const LIMITE_ESPERA_MS = 1000;

/** true quando o navegador tem View Transitions e o movimento nao foi reduzido. */
function podeTransicionar(): boolean {
  return (
    typeof document !== 'undefined' &&
    typeof document.startViewTransition === 'function' &&
    deveAnimarTrocaDeRota()
  );
}

/**
 * UX-060: View Transitions na troca de rota.
 *
 * O App usa `BrowserRouter` (modo declarativo), entao `navigate(to, {
 * viewTransition: true })` nao existe. A transicao e aberta aqui e a navegacao
 * acontece dentro do callback.
 *
 * Com o `BrowserRouter` a troca de rota e uma transicao do React
 * (`startTransition`), ou seja, o DOM novo so existe depois do commit. Por isso
 * o callback devolve uma Promise que so resolve quando a rota nova ja foi
 * pintada: resolver antes faria o navegador fotografar a tela velha duas vezes.
 *
 * Fica desligado quando o usuario ou o sistema pedem menos movimento; o CSS
 * (`html[data-rota-animada='true']`) so troca o fade do AppLayout pela View
 * Transition quando o recurso esta ativo.
 */
export function useTransicaoDeRota(): (to: To, options?: NavigateOptions) => void {
  const navigate = useNavigate();
  const location = useLocation();
  const navV2Ativa = useNavV2Ativa();
  const pendenteRef = useRef<(() => void) | null>(null);
  const chaveRef = useRef(location.key);

  useEffect(() => {
    if (chaveRef.current === location.key) return;
    chaveRef.current = location.key;
    const pendente = pendenteRef.current;
    if (!pendente) return;
    pendenteRef.current = null;
    // Um frame a mais para o conteudo novo entrar na foto antes de liberar.
    const quadro = requestAnimationFrame(() => pendente());
    return () => cancelAnimationFrame(quadro);
  }, [location.key]);

  useEffect(() => {
    if (!navV2Ativa || !podeTransicionar()) return;
    const raiz = document.documentElement;
    raiz.dataset.rotaAnimada = 'true';
    return () => {
      delete raiz.dataset.rotaAnimada;
    };
  }, [navV2Ativa]);

  return useCallback(
    (to: To, options?: NavigateOptions) => {
      if (!navV2Ativa || !podeTransicionar()) {
        void navigate(to, options);
        return;
      }
      // Outra troca ainda esperando o commit: solta a anterior para o navegador
      // nao ficar preso a uma transicao que nunca termina.
      pendenteRef.current?.();
      document.startViewTransition(
        () =>
          new Promise<void>((resolver) => {
            let concluida = false;
            const concluir = () => {
              if (concluida) return;
              concluida = true;
              clearTimeout(relogio);
              pendenteRef.current = null;
              resolver();
            };
            const relogio = setTimeout(concluir, LIMITE_ESPERA_MS);
            pendenteRef.current = concluir;
            void navigate(to, options);
          }),
      );
    },
    [navigate, navV2Ativa],
  );
}
