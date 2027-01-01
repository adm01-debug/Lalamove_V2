import { useRef, useState, useCallback } from 'react';
import {
  motion,
  AnimatePresence,
  containerVariants,
  itemVariants,
  panelVariants,
} from '@/components/ui/motion';
import { Flame, Zap, RefreshCw, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useMapboxToken } from '@/components/map/hooks/useMapboxToken';
import { GeoHeatmap } from '@/components/map/GeoHeatmap';
import type { HeatmapSeries } from '@/components/map/heatmapTipos';
import { useDeliveryHeatmapData, type HeatmapPoint } from '@/hooks/useDeliveryHeatmapData';
import {
  HeatmapFiltersPanel,
  HeatmapLegendPanel,
  HeatmapActionButtons,
} from './heatmap/HeatmapControls';
import { HeatmapStatsPanel } from './heatmap/HeatmapStatsPanel';
import { DataErrorBanner } from '@/components/ui/data-error-banner';
import { EmptyState } from '@/components/ui/empty-state';

type HeatmapType = 'pickup' | 'delivery' | 'both';

/**
 * Item 597: esta tela deixou de ter o proprio motor de mapa. O heatmap vem de
 * `GeoHeatmap` (components/map), o mesmo componente do relatório geográfico —
 * antes eram dois Mapbox com paletas e regras de peso diferentes.
 */
export function HeatmapPage() {
  const mapWrapper = useRef<HTMLDivElement>(null);
  const { error } = useMapboxToken();
  const [days, setDays] = useState(30);
  const [heatmapType, setHeatmapType] = useState<HeatmapType>('both');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showStats, setShowStats] = useState(true);
  // A tela nao controla um `mapboxgl.Map` proprio, mas o ciclo de vida do mapa
  // vive no GeoHeatmap; aqui so guardamos a referencia para o container.
  const {
    data,
    isLoading: dataLoading,
    isError: dataError,
    refetch,
  } = useDeliveryHeatmapData(days);

  const series: HeatmapSeries[] =
    heatmapType === 'pickup' ? ['coletas'] : heatmapType === 'delivery' ? ['entregas'] : ['coletas', 'entregas'];
  const comoPontoDeCalor = useCallback(
    (pontos: HeatmapPoint[] | undefined) =>
      (pontos ?? []).map((p) => ({
        lat: p.latitude,
        lng: p.longitude,
        // O calor pesa pela quantidade no local; de 10 em diante ja e o maximo.
        cost: Math.min(p.weight, 10),
        delay: 0,
      })),
    [],
  );

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      mapWrapper.current?.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };
  // Item 747 (A-FE-24): período sem pontos não pode parecer um mapa vazio sem explicação.
  const pontosVisiveis =
    heatmapType === 'pickup'
      ? (data?.pickupPoints.length ?? 0)
      : heatmapType === 'delivery'
        ? (data?.deliveryPoints.length ?? 0)
        : (data?.pickupPoints.length ?? 0) + (data?.deliveryPoints.length ?? 0);
  const semPontos = !!data && !dataError && !dataLoading && pontosVisiveis === 0;
  const textoVazio =
    heatmapType === 'pickup'
      ? {
          title: 'Nenhuma coleta no período',
          description: `Não há coletas registradas nos últimos ${days} dias.`,
        }
      : heatmapType === 'delivery'
        ? {
            title: 'Nenhuma entrega no período',
            description: `Não há entregas registradas nos últimos ${days} dias.`,
          }
        : {
            title: 'Nenhuma entrega no período',
            description: `Não há coletas nem entregas registradas nos últimos ${days} dias.`,
          };

  // Item 597: o mapa passou a viver no GeoHeatmap, que reenquadra sozinho nos
  // pontos carregados. "Recentralizar" remonta o componente para voltar ao
  // enquadramento inicial sem precisar de um `mapboxgl.Map` aqui na pagina.
  const [chaveMapa, setChaveMapa] = useState(0);
  const resetView = () => setChaveMapa((k) => k + 1);

  if (error) {
    return (
      <div className="h-full flex flex-col p-6">
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center p-8 rounded-2xl bg-gradient-to-br from-destructive/10 to-destructive/5 border border-destructive/20">
            <div className="w-16 h-16 rounded-full bg-destructive/20 flex items-center justify-center mx-auto mb-4">
              <Flame aria-hidden="true" className="w-8 h-8 text-destructive" />
            </div>
            <h3 className="text-lg font-semibold text-foreground mb-2">Erro ao Carregar Mapa</h3>
            <p className="text-muted-foreground mb-4">{error}</p>
            <Button variant="outline" onClick={() => window.location.reload()}>
              <RefreshCw aria-hidden="true" className="w-4 h-4 mr-2" />
              Tentar Novamente
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      // `h-full` nao resolve aqui (o conteudo do AppLayout nao tem altura fixa) e o
      // quadro do mapa ficava com 2 px.
      className="h-[calc(100vh-6rem)] min-h-[640px] flex flex-col gap-4 p-4 md:p-6 bg-gradient-to-br from-background via-background to-primary/5"
      initial="hidden"
      animate="visible"
      variants={containerVariants}
    >
      {/* Header */}
      <motion.div
        className="flex flex-col md:flex-row md:items-center justify-between gap-4"
        variants={itemVariants}
      >
        <div className="flex items-center gap-4">
          <motion.div
            className="relative"
            whileHover={{ scale: 1.1, rotate: 5 }}
            transition={{ type: 'spring', stiffness: 400, damping: 10 }}
          >
            <div className="absolute inset-0 bg-gradient-to-br from-orange-500 to-red-600 rounded-xl blur-lg opacity-50 animate-pulse" />
            <div className="relative p-3 rounded-xl bg-gradient-to-br from-orange-500 to-red-600 shadow-lg">
              <Flame aria-hidden="true" className="w-6 h-6 text-white" />
            </div>
          </motion.div>
          <div>
            <h2 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
              Mapa de Calor
            </h2>
            <p className="text-sm text-muted-foreground flex items-center gap-2">
              <Zap aria-hidden="true" className="w-3 h-3 text-primary" />
              Visualização em tempo real das zonas de maior atividade
            </p>
          </div>
        </div>
        <AnimatePresence>
          {data && (
            <motion.div
              className="flex items-center gap-3"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
            >
              <motion.div
                className="flex items-center gap-4 px-4 py-2 rounded-xl bg-card/50 backdrop-blur-sm border border-border/50"
                whileHover={{ scale: 1.02 }}
              >
                <div className="flex items-center gap-2">
                  <motion.div
                    className="w-2 h-2 rounded-full bg-cyan-500"
                    animate={{ scale: [1, 1.2, 1] }}
                    transition={{ duration: 2, repeat: Infinity }}
                  />
                  <span className="text-sm font-medium">{data.pickupPoints.length}</span>
                  <span className="text-xs text-muted-foreground">coletas</span>
                </div>
                <div className="w-px h-4 bg-border" />
                <div className="flex items-center gap-2">
                  <motion.div
                    className="w-2 h-2 rounded-full bg-accent"
                    animate={{ scale: [1, 1.2, 1] }}
                    transition={{ duration: 2, repeat: Infinity, delay: 0.5 }}
                  />
                  <span className="text-sm font-medium">{data.deliveryPoints.length}</span>
                  <span className="text-xs text-muted-foreground">entregas</span>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* Map */}
      <motion.div
        ref={mapWrapper}
        className="flex-1 relative rounded-2xl overflow-hidden border border-border/50 shadow-2xl shadow-primary/5"
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.2, type: 'spring', stiffness: 300, damping: 24 }}
      >
        <motion.div
          className="absolute top-4 left-4 z-20 flex flex-col gap-3 max-w-xs"
          variants={panelVariants}
          initial="hidden"
          animate="visible"
        >
          <HeatmapFiltersPanel
            days={days}
            setDays={setDays}
            heatmapType={heatmapType}
            setHeatmapType={setHeatmapType}
          />
          <HeatmapLegendPanel heatmapType={heatmapType} />
        </motion.div>
        <HeatmapActionButtons
          onRefresh={() => refetch()}
          onResetView={resetView}
          onToggleFullscreen={toggleFullscreen}
          isRefreshing={dataLoading}
          isFullscreen={isFullscreen}
        />
        {data && (
          <HeatmapStatsPanel stats={data.stats} showStats={showStats} setShowStats={setShowStats} />
        )}
        {dataError && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-background/80 backdrop-blur-sm px-4">
            <div className="w-full max-w-sm">
              <DataErrorBanner
                message="Não foi possível carregar os pontos do mapa de calor."
                details="O mapa aparece sem as coletas e entregas do período."
                onRetry={() => refetch()}
              />
            </div>
          </div>
        )}
        {dataLoading && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-background/60 backdrop-blur-sm">
            <motion.div
              className="flex flex-col items-center gap-3"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
            >
              <div className="relative">
                <div className="absolute inset-0 bg-gradient-to-br from-primary to-accent rounded-full blur-xl opacity-50 animate-pulse" />
                <Loader2 aria-hidden="true" className="w-10 h-10 text-primary animate-spin relative" />
              </div>
              <p className="text-sm text-muted-foreground font-medium">
                Carregando mapa de calor...
              </p>
            </motion.div>
          </div>
        )}
        {semPontos && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-background/60 backdrop-blur-sm px-4">
            <EmptyState
              icon={<Flame aria-hidden="true" className="w-6 h-6" />}
              title={textoVazio.title}
              description={textoVazio.description}
              action={{ label: 'Atualizar', onClick: () => refetch() }}
            />
          </div>
        )}
        <div className="absolute inset-0">
          <GeoHeatmap
            key={chaveMapa}
            points={comoPontoDeCalor(data?.deliveryPoints)}
            pickupPoints={comoPontoDeCalor(data?.pickupPoints)}
            series={series}
            metric="cost"
            height="100%"
            showClusters={false}
            showLegend={false}
            className="rounded-2xl"
          />
        </div>
      </motion.div>
    </motion.div>
  );
}
