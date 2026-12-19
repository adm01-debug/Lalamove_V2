import * as React from "react";

const MOBILE_BREAKPOINT = 768;
// Plano de navegacao, decisao 2.4: o tablet vai de 768px ao inicio do desktop.
const TABLET_BREAKPOINT = 1024;

export function useIsMobile() {
  const [isMobile, setIsMobile] = React.useState<boolean | undefined>(undefined);

  React.useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
    const onChange = () => {
      setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
    };
    mql.addEventListener("change", onChange);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  return !!isMobile;
}

/**
 * Etapa 185 (item 676): 768–1023px. Faixa em que o menu lateral e a trilha
 * trocam para a versao de icones/compacta (decisao 2.4 do plano de navegacao).
 */
export function useIsTablet() {
  const naFaixaTablet = () =>
    typeof window !== "undefined" &&
    window.innerWidth >= MOBILE_BREAKPOINT &&
    window.innerWidth < TABLET_BREAKPOINT;
  // Le a largura ja na primeira renderizacao: o tablet nao pode piscar o menu
  // expandido antes do efeito rodar.
  const [isTablet, setIsTablet] = React.useState<boolean>(naFaixaTablet);

  React.useEffect(() => {
    const mql = window.matchMedia(
      `(min-width: ${MOBILE_BREAKPOINT}px) and (max-width: ${TABLET_BREAKPOINT - 1}px)`,
    );
    const onChange = () => setIsTablet(naFaixaTablet());
    mql.addEventListener("change", onChange);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsTablet(naFaixaTablet());
    return () => mql.removeEventListener("change", onChange);
  }, []);

  return isTablet;
}
