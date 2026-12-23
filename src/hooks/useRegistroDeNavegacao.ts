import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import {
  amostraDoHeatmap,
  celulaDaGrade,
  idDaSessao,
  instalarEnvioAoFechar,
  trackNavigation,
  type ViaDeNavegacao,
} from '@/services/navigationTelemetry';
import { useExperimentContext } from '@/hooks/experimentoContexto';
import { resolverMarcacao } from '@/hooks/marcacaoDeExperimento';

/**
 * Etapas 166/167: registra a troca de tela com a rota de origem, a de destino e
 * o tempo que o usuario ficou na anterior.
 *
 * O "como" (via) vem da marca que quem navegou deixou em `marcarVia`: o menu,
 * o Voltar do cabecalho, o atalho e o FAB sabem por onde sairam; o Voltar do
 * navegador e detectado pelo evento `popstate`.
 *
 * Roda uma vez por troca de rota (o `AppLayout` e o layout unico das telas
 * internas), entao nenhum dos dois lados precisa se cadastrar em paralelo.
 *
 * Etapas 168/169: o `browser_back` sai junto com a troca marcada como
 * `browser-back` (mesma origem/destino do `route_change`), e o `dead_end` sai
 * quando a visita anterior durou >= 3 s e terminou em POP sem nenhum clique
 * interno: a tela ficou aberta, o operador tentou e saiu pelo navegador. O
 * `to_path` do `dead_end` e a tela abandonada (a que e um beco), para o painel
 * mostrar o aviso na linha dela.
 */

const LIMITE_DE_BECO_MS = 3_000;
const ALVO_INTERNO = 'button, a, input, select, textarea, [role="button"], [role="tab"], [data-track-id]';

let viaDaProximaTroca: string | null = null;

/**
 * Avisa como a PROXIMA troca de rota vai acontecer. Quem chama e a navegacao
 * que sabe o nome dela (menu, breadcrumb, Voltar, atalho, FAB, busca).
 */
export function marcarVia(via: ViaDeNavegacao | string): void {
  viaDaProximaTroca = via;
}

/** Para os testes: esquece a marca pendente. */
export function esquecerVia(): void {
  viaDaProximaTroca = null;
}

/** Detecta o Voltar do navegador: `popstate` dispara antes do React trocar de rota. */
export function instalarDeteccaoDePopstate(
  target: Window = window,
): () => void {
  const aoVoltar = () => {
    marcarVia('browser-back');
  };
  target.addEventListener('popstate', aoVoltar);
  return () => target.removeEventListener('popstate', aoVoltar);
}

/**
 * Etapa 172 (KPI 5): 3 ou mais cliques no mesmo controle em 1 s viram um
 * `rage_click`. O alvo e o `data-track-id` mais proximo (ou o proprio elemento,
 * quando o controle nao tem marcador): aponta o botao que parece clicavel e nao e,
 * ou a lentidao que fez o operador clicar de novo.
 */
export function instalarDeteccaoDeRageClick(target: Document = document): () => void {
  let ultimo: { alvo: string; quando: number; vezes: number } | null = null;
  const aoClicar = (evento: MouseEvent) => {
    const elemento = (evento.target as Element | null)?.closest('button, a, [role="button"], [data-track-id]');
    if (!elemento) return;
    const alvo = elemento.getAttribute('data-track-id') || elemento.tagName.toLowerCase();
    const agora = Date.now();
    if (ultimo && ultimo.alvo === alvo && agora - ultimo.quando <= 1_000) {
      ultimo.vezes += 1;
      ultimo.quando = agora;
      if (ultimo.vezes === 3) {
        trackNavigation({ event: 'rage_click', to_path: window.location.pathname, via: alvo.slice(0, 40) as ViaDeNavegacao });
      }
      return;
    }
    ultimo = { alvo, quando: agora, vezes: 1 };
  };
  target.addEventListener('click', aoClicar);
  return () => target.removeEventListener('click', aoClicar);
}

/**
 * Etapa 176: heatmap de cliques proprio. So as sessoes sorteadas (5%) gravam,
 * e o dado e a celula da grade 20x20 do viewport — nunca coordenada crua,
 * screenshot ou gravacao de sessao. Clique no mapa/canvas (`[data-tracking="off"]`)
 * fica de fora: o pan arrastaria o heatmap para o canto.
 */
export function instalarHeatmapDeCliques(
  target: Document = document,
  decidirAmostra: () => boolean = () => amostraDoHeatmap(idDaSessao()),
): () => void {
  let amostrar: boolean | null = null;
  const aoClicar = (evento: MouseEvent) => {
    const alvo = evento.target as Element | null;
    if (!alvo || alvo.closest('[data-tracking="off"]')) return;
    amostrar ??= decidirAmostra();
    if (!amostrar) return;
    const celula = celulaDaGrade(evento.clientX, evento.clientY, window.innerWidth, window.innerHeight);
    if (!celula) return;
    trackNavigation({ event: 'click_grid', click_grid: celula, to_path: window.location.pathname });
  };
  target.addEventListener('click', aoClicar);
  return () => target.removeEventListener('click', aoClicar);
}

export function useRegistroDeNavegacao(): void {
  const location = useLocation();
  const anteriorRef = useRef<{ path: string; desde: number } | null>(null);
  const cliqueInternoRef = useRef(false);
  // Etapa 178: o braco do experimento da tela que esta sendo deixada viaja no
  // `via` (`menu|back-button-label=icone+texto`) e o texto legivel no `variante`.
  const { atribuicoes } = useExperimentContext();
  const atribuicoesRef = useRef(atribuicoes);
  useEffect(() => {
    atribuicoesRef.current = atribuicoes;
  }, [atribuicoes]);

  useEffect(() => instalarEnvioAoFechar(), []);
  useEffect(() => instalarDeteccaoDeRageClick(), []);
  useEffect(() => instalarHeatmapDeCliques(), []);

  // Etapa 169: clique em controle de verdade dentro do app (nao o fundo da
  // pagina nem o mapa) diz que a visita nao terminou em beco sem saida.
  useEffect(() => {
    const aoClicar = (evento: MouseEvent) => {
      const alvo = evento.target as Element | null;
      if (alvo?.closest(ALVO_INTERNO)) cliqueInternoRef.current = true;
    };
    document.addEventListener('click', aoClicar, true);
    return () => document.removeEventListener('click', aoClicar, true);
  }, []);

  useEffect(() => {
    const agora = performance.now();
    const anterior = anteriorRef.current;
    const primaria = location.hash === '' && anterior === null;
    const viaCrua = primaria ? 'deep-link' : (viaDaProximaTroca ?? 'programatico');
    const duracao = anterior ? Math.max(0, Math.round(agora - anterior.desde)) : undefined;

    const marcacao = resolverMarcacao(viaCrua, atribuicoesRef.current);
    trackNavigation({
      event: 'route_change',
      from_path: anterior?.path,
      to_path: location.pathname,
      via: marcacao.via,
      variante: marcacao.rotulo ?? undefined,
      duration_ms: duracao,
    });
    if (viaCrua === 'browser-back' && anterior) {
      trackNavigation({
        event: 'browser_back',
        from_path: anterior.path,
        to_path: location.pathname,
        via: 'browser-back',
      });
      // Etapa 169: ficou >= 3 s na tela, nao clicou em nada e saiu pelo POP.
      if ((duracao ?? 0) >= LIMITE_DE_BECO_MS && !cliqueInternoRef.current) {
        trackNavigation({
          event: 'dead_end',
          from_path: anterior.path,
          to_path: anterior.path,
          via: 'browser-back',
          duration_ms: duracao,
        });
      }
    }
    viaDaProximaTroca = null;
    cliqueInternoRef.current = false;
    anteriorRef.current = { path: location.pathname, desde: agora };
  }, [location.pathname, location.hash]);
}
