import { Suspense, ReactNode, useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorBoundary } from '@/components/ErrorBoundary';

/**
 * Etapa 103: cada painel do dashboard carrega e falha sozinho. Sem isto, um
 * painel lento segurava o `Suspense` unico da pagina (dashboard inteiro em
 * esqueleto) e um painel quebrado derrubava todos os outros cartoes.
 */
interface CardBoundaryProps {
  /** Nome do painel, usado no aviso de falha e no relatorio de monitoramento. */
  name: string;
  /** Altura do esqueleto enquanto o chunk do painel desce. */
  height?: string;
  children: ReactNode;
}

function CardFallback({ name, onRetry }: { name: string; onRetry: () => void }) {
  return (
    <div className="glass-card rounded-xl p-4 md:p-6" role="alert">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-destructive/20 bg-destructive/10">
          <AlertTriangle className="h-4 w-4 text-destructive" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground">
            O painel “{name}” não pôde ser exibido
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            O restante do dashboard continua funcionando.
          </p>
          <Button variant="outline" size="sm" className="mt-3 gap-2" onClick={onRetry}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Tentar novamente
          </Button>
        </div>
      </div>
    </div>
  );
}

export function CardBoundary({ name, height = 'h-40', children }: CardBoundaryProps) {
  const [attempt, setAttempt] = useState(0);

  return (
    <ErrorBoundary
      key={attempt}
      scope={`dashboard:${name}`}
      fallback={<CardFallback name={name} onRetry={() => setAttempt((atual) => atual + 1)} />}
    >
      <Suspense fallback={<Skeleton className={`${height} w-full rounded-2xl`} aria-hidden="true" />}>
        {children}
      </Suspense>
    </ErrorBoundary>
  );
}
