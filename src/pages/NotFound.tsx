import { logger } from '@/utils/logger';
import { useLocation, useNavigate, Link } from "react-router-dom";
import { useEffect, useMemo } from "react";
import { Button } from '@/components/ui/button';
import { Home, ArrowLeft, Compass } from 'lucide-react';
import { routeConfig, segmentoDePath } from '@/routes/route-config';

// UX-018: rotas usadas quando o path tentado nao sugere nada por prefixo.
const SUGESTOES_PADRAO = ['/orders', '/live-map', '/alerts'];

/**
 * 404 dentro do AppLayout (UX-018): a tela aparece com cabecalho, menu e
 * breadcrumb como qualquer outra, em pt-BR, e oferece atalhos para as rotas do
 * mesmo assunto em vez de so "voltar".
 */
const NotFound = () => {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    logger.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  const sugestoes = useMemo(() => {
    const segmento = segmentoDePath(location.pathname);
    const doAssunto = segmento
      ? routeConfig.filter(
          (rota) => rota.menu && rota.path !== location.pathname && segmentoDePath(rota.path) === segmento,
        )
      : [];
    return [...doAssunto, ...SUGESTOES_PADRAO.map((p) => routeConfig.find((r) => r.path === p))]
      .filter((rota): rota is (typeof routeConfig)[number] => Boolean(rota))
      .slice(0, 3);
  }, [location.pathname]);

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-6 py-12 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted">
        <Compass className="h-7 w-7 text-muted-foreground" aria-hidden="true" />
      </div>
      <div className="space-y-2">
        <h2 className="text-xl font-semibold">Página não encontrada</h2>
        <p className="text-sm text-muted-foreground">
          Não existe tela em <code className="rounded bg-muted px-1.5 py-0.5">{location.pathname}</code>.
          Confira o endereço ou use um dos atalhos abaixo.
        </p>
      </div>

      {sugestoes.length > 0 && (
        <nav aria-label="Rotas sugeridas" className="flex w-full flex-col gap-2">
          {sugestoes.map((rota) => (
            <Link
              key={rota.path}
              to={rota.path}
              className="flex flex-col rounded-xl border border-border/60 bg-card px-4 py-3 text-left transition-colors hover:border-primary/40 hover:bg-secondary/40"
            >
              <span className="text-sm font-medium">{rota.label}</span>
              <span className="text-xs text-muted-foreground">{rota.description}</span>
            </Link>
          ))}
        </nav>
      )}

      <div className="flex items-center justify-center gap-3">
        <Link to="/">
          <Button variant="outline">
            <Home aria-hidden="true" className="mr-2 h-4 w-4" />
            Ir para o Dashboard
          </Button>
        </Link>
        <Button variant="ghost" onClick={() => navigate(-1)}>
          <ArrowLeft aria-hidden="true" className="mr-2 h-4 w-4" />
          Voltar
        </Button>
      </div>
    </div>
  );
};

export default NotFound;