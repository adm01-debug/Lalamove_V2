import { useEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

/**
 * Item 482 (UX-016): guarda a rolagem de cada entrada do historico pelo
 * `location.key` do react-router. Ao voltar (POP) restaura a posicao exata da
 * lista; ao abrir uma tela nova (PUSH/REPLACE) sobe para o topo. O mapa fica
 * em sessionStorage para sobreviver a recarga e nao vazar entre abas.
 */
const CHAVE_MAPA = 'lalamove:scroll-por-rota';

type ElementoDeScroll = HTMLElement | Window;

function lerMapa(): Record<string, number> {
  try {
    const bruto = sessionStorage.getItem(CHAVE_MAPA);
    if (!bruto) return {};
    const lido: unknown = JSON.parse(bruto);
    return lido && typeof lido === 'object' ? (lido as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function gravarMapa(mapa: Record<string, number>): void {
  try {
    sessionStorage.setItem(CHAVE_MAPA, JSON.stringify(mapa));
  } catch {
    // sessionStorage cheio/bloqueado: a restauracao vira melhor esforco.
  }
}

function elementoDeScroll(): ElementoDeScroll {
  return document.getElementById('main-content') ?? window;
}

function scrollTopDe(el: ElementoDeScroll): number {
  if (el === window) return window.scrollY;
  return (el as HTMLElement).scrollTop;
}

function rolarPara(el: ElementoDeScroll, top: number): void {
  if (el === window) {
    window.scrollTo(0, top);
    return;
  }
  const elemento = el as HTMLElement;
  if (typeof elemento.scrollTo === 'function') elemento.scrollTo(0, top);
  else elemento.scrollTop = top;
}

export function useScrollRestoration(): void {
  const location = useLocation();
  const navigationType = useNavigationType();
  // O mapa e criado uma vez por montagem; leituras/escritas seguintes usam a ref.
  const mapaRef = useRef<Record<string, number> | null>(null);
  if (mapaRef.current === null) mapaRef.current = lerMapa();

  useEffect(() => {
    const chave = location.key;
    const el = elementoDeScroll();
    const mapa = mapaRef.current!;
    const salvar = () => {
      mapa[chave] = scrollTopDe(el);
      gravarMapa(mapa);
    };
    let quadroPendente = 0;
    const aoRolar = () => {
      cancelAnimationFrame(quadroPendente);
      quadroPendente = requestAnimationFrame(salvar);
    };
    el.addEventListener('scroll', aoRolar, { passive: true });
    return () => {
      cancelAnimationFrame(quadroPendente);
      // Salva a posicao da rota que esta sendo deixada antes de a nova rolar.
      salvar();
      el.removeEventListener('scroll', aoRolar);
    };
  }, [location.key]);

  useEffect(() => {
    const el = elementoDeScroll();
    const salvo = navigationType === 'POP' ? mapaRef.current?.[location.key] : undefined;
    if (typeof salvo === 'number' && salvo > 0) {
      let cancelado = false;
      let quadros = 0;
      let quadro = 0;
      // A pagina lazy pode montar depois do efeito; tenta por ate ~1s.
      const tentar = () => {
        if (cancelado) return;
        rolarPara(el, salvo);
        quadros += 1;
        if (Math.abs(scrollTopDe(el) - salvo) > 1 && quadros < 60) {
          quadro = requestAnimationFrame(tentar);
        }
      };
      quadro = requestAnimationFrame(tentar);
      return () => {
        cancelado = true;
        cancelAnimationFrame(quadro);
      };
    }
    rolarPara(el, 0);
  }, [location.key, navigationType]);
}
