import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageLoader } from '@/components/ui/page-loader';
import { destinoDeVoltar, rotaPorPath } from '@/routes/route-config';
import { useNavigationHistory } from '@/hooks/navegacao';
import { ESTADO_VOLTA } from '@/lib/voltaNavegacao';

/** Item 483 (etapa 73): acima disso o carregamento de rota vira erro navegavel. */
export const TIMEOUT_CARREGAMENTO_MS = 10_000;

function Carregado({
  aoCarregar,
  gatilho,
  children,
}: {
  aoCarregar: (chave: string) => void;
  gatilho: string;
  children: ReactNode;
}) {
  // Navegar so mudando a query (filtro, aba, paginacao, overlay) troca
  // `location.key` sem remontar o conteudo: sem este gatilho o temporizador
  // re-armado expirava com a tela ja carregada e derrubava a pagina.
  useEffect(() => {
    aoCarregar(gatilho);
  }, [aoCarregar, gatilho]);
  return <>{children}</>;
}

interface Props {
  children: ReactNode;
  timeoutMs?: number;
}

/**
 * Item 483: se o chunk da rota nao montar em 10 s, troca o spinner infinito por
 * um cartao com "Tentar de novo" e "Voltar para <destino>". O destino sobe a
 * hierarquia declarada em route-config (nunca navigate(-1) cego).
 */
export function RouteLoadingGuard({ children, timeoutMs = TIMEOUT_CARREGAMENTO_MS }: Props) {
  const location = useLocation();
  const navigate = useNavigate();
  const [expirou, setExpirou] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Ultima chave para a qual o conteudo ja montou: efeito de filho roda antes
  // do efeito do pai, entao quando o temporizador e re-armado aqui o ref ja
  // diz se ha chunk pendente. Sem isso, uma navegacao que so troca a query
  // re-armava o temporizador para sempre — a tela em cache nunca remonta o
  // `Carregado` e o aviso derrubava a pagina depois de 10 s.
  const carregadoPara = useRef<string | null>(null);
  const [anterior] = useNavigationHistory();
  const chave = `${location.key}:${tentativa}`;
  const [chaveAtual, setChaveAtual] = useState(chave);

  if (chave !== chaveAtual) {
    setChaveAtual(chave);
    setExpirou(false);
  }
  const cancelarTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const aoCarregar = useCallback((chaveCarregada: string) => {
    carregadoPara.current = chaveCarregada;
    cancelarTimer();
  }, [cancelarTimer]);

  useEffect(() => {
    if (carregadoPara.current === chaveAtual) return;
    const id = setTimeout(() => {
      timerRef.current = null;
      setExpirou(true);
    }, timeoutMs);
    timerRef.current = id;
    return () => {
      clearTimeout(id);
      if (timerRef.current === id) timerRef.current = null;
    };
  }, [chaveAtual, timeoutMs]);

  if (expirou) {
    const destino = destinoDeVoltar(location.pathname, anterior);
    const rotulo = rotaPorPath(destino)?.label ?? (destino === '/' ? 'Início' : destino);
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-4">
        <div role="alert" className="w-full max-w-lg rounded-2xl border border-border/50 bg-card/95 p-6 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-destructive/20 bg-destructive/10">
              <AlertTriangle aria-hidden="true" className="h-6 w-6 text-destructive" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-foreground">A tela demorou para carregar</h2>
              <p className="text-sm text-muted-foreground">
                A conexão pode estar lenta ou houve uma atualização do sistema.
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <Button
              className="flex-1 gap-2"
              onClick={() => {
                cancelarTimer();
                setExpirou(false);
                setTentativa((t) => t + 1);
              }}
            >
              <RefreshCw aria-hidden="true" className="h-4 w-4" />
              Tentar de novo
            </Button>
            <Button variant="outline" className="flex-1 gap-2" onClick={() => navigate(destino, { state: ESTADO_VOLTA })}>
              <ArrowLeft aria-hidden="true" className="h-4 w-4" />
              Voltar para {rotulo}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Suspense key={tentativa} fallback={<PageLoader />}>
      <Carregado aoCarregar={aoCarregar} gatilho={chaveAtual}>{children}</Carregado>
    </Suspense>
  );
}
