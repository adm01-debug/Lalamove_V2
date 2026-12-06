import { Suspense, lazy } from 'react';
import { Map } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { useNavigate } from 'react-router-dom';

// Etapa 299: `LiveMap` importa `mapbox-gl` (1,9 MB, 486 KB gzip). Este componente
// vive no chunk do dashboard, que ja e pre-carregado; importar o mapa aqui
// estaticamente fazia o mapbox-gl baixar no login de quem nunca abre o mapa.
// Sob demanda, ele so desce quando o dashboard pinta.
const LiveMap = lazy(() =>
  import('@/components/map/LiveMap').then((modulo) => ({ default: modulo.LiveMap })),
);

interface LiveMapPlaceholderProps {
  className?: string;
}

export function LiveMapPlaceholder({ className }: LiveMapPlaceholderProps) {
  const navigate = useNavigate();
  
  return (
    <div className={cn(
      "glass-card rounded-xl overflow-hidden relative",
      className
    )}>
      {/* Header overlay */}
      <div className="absolute top-0 left-0 right-0 p-4 z-20 pointer-events-none">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 pointer-events-auto">
            <div className="p-2 rounded-lg bg-primary/20 glow-primary">
              <Map className="w-4 h-4 text-primary" />
            </div>
            <h3 className="font-semibold text-foreground">Mapa ao Vivo</h3>
          </div>
          <Button 
            variant="secondary" 
            size="sm"
            className="pointer-events-auto"
            onClick={() => navigate('/live-map')}
          >
            Ver em tela cheia
          </Button>
        </div>
      </div>

      {/* Live Map */}
      <Suspense fallback={<Skeleton className="h-full w-full" aria-hidden="true" />}>
        <LiveMap 
          className="h-full" 
          showControls={false}
          initialZoom={11}
        />
      </Suspense>
    </div>
  );
}
