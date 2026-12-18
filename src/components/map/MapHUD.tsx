import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Wifi, Navigation, Shield, Clock, Zap, ExternalLink, Eye, MessageSquare, AlertTriangle } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { openExternal } from '@/lib/html';
import { toConversaUrl } from '@/lib/phone';
import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/utils/logger';
import { 
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { TrackingData } from './hooks/useTrackingData';
import { formatRouteBadge } from './googleLayers';

/** Acima disso o GPS para de atualizar e o operador precisa saber. */
const PING_ALERTA_S = 120;

/**
 * Alerta crítico do HUD — item novo derivado do 734.
 *
 * O botão existia desde a "Stage 10" mas não tinha `onClick`: apertar não fazia
 * nada. O caminho é o mesmo dos outros alertas do sistema — grava em `alerts`
 * e enfileira a notificação (`send-notification` confere `alert_configurations`
 * antes de sair), então o alerta aparece no painel e chega em quem a operação
 * configurou. `alerts` só aceita `alert_type` existente, por isso o tipo do
 * banco é fixo e o motivo do operador fica em `metadata`.
 */
export const TIPO_ALERTA_MANUAL = 'OPERATOR_ATTENTION' as const;

export interface AlertaManualDoHud {
  type: typeof TIPO_ALERTA_MANUAL;
  severity: 'CRITICAL';
  title: string;
  message: string;
  metadata: {
    origem: 'MapHUD';
    motivo: string | null;
    disparado_em: string;
    lat: number;
    lng: number;
  };
}

export function montarAlertaManual(
  tracking: Pick<TrackingData, 'driver' | 'order' | 'current_latitude' | 'current_longitude'>,
  motivo: string,
  agora: Date = new Date(),
): AlertaManualDoHud {
  const motorista = tracking.driver?.name || 'Motorista';
  const pedido = tracking.order?.internal_order_id || tracking.order?.lalamove_id || 'sem pedido';
  const texto = motivo.trim();
  return {
    type: TIPO_ALERTA_MANUAL,
    severity: 'CRITICAL',
    title: `Alerta crítico disparado pelo operador — ${pedido}`,
    message: texto
      ? `${motorista} (${pedido}): ${texto}`
      : `${motorista} (${pedido}): alerta crítico disparado manualmente pelo painel.`,
    metadata: {
      origem: 'MapHUD',
      motivo: texto || null,
      disparado_em: agora.toISOString(),
      lat: tracking.current_latitude,
      lng: tracking.current_longitude,
    },
  };
}

interface MapHUDProps {
  selectedTracking: TrackingData | null;
  offRoute?: boolean;
  stoppedTime?: number; // seconds
  etaOriginal?: number;
  offRouteThreshold?: number;
  geofenceRadius?: number;
  stoppedThreshold?: number;
  trend?: 'improving' | 'worsening' | 'stable';
}

export function MapHUD({ 
  selectedTracking, 
  offRoute, 
  stoppedTime, 
  etaOriginal, 
  offRouteThreshold = 500,
  geofenceRadius = 300,
  stoppedThreshold = 15,
  trend = 'stable'
}: MapHUDProps) {
  const { t } = useTranslation();
  // Etapa 178: bateria, sinal e clima eram fabricados (sorteio e constante); o
  // sistema nao tem sensor de dispositivo, entao mostra a idade do ultimo ping
  // de GPS, que e o dado real que existe e que o operador precisa ver.
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  if (!selectedTracking) return null;

  const idadePingS = selectedTracking.last_updated
    ? Math.max(0, Math.round((agora - new Date(selectedTracking.last_updated).getTime()) / 1000))
    : null;
  const pingParado = idadePingS !== null && idadePingS > PING_ALERTA_S;
  const riskLevel = selectedTracking.is_on_route ? 'Baixo' : 'Alto';
  // Etapa 77: badge de ETA + distancia ate a proxima parada. `--` quando o
  // backend ainda nao calculou (pedido sem geocodificacao completa).
  const routeBadge = formatRouteBadge(
    selectedTracking.distance_to_next_stop_m,
    selectedTracking.eta_minutes,
  );
  const driverName = selectedTracking.driver?.name || 'Motorista';

  const openStreetView = () => {
    const url = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${selectedTracking.current_latitude},${selectedTracking.current_longitude}`;
    openExternal(url);
  };

  const sendWhatsApp = () => {
    const phone = selectedTracking.driver?.phone || '';
    const link = toConversaUrl(phone);
    if (link) openExternal(link);
  };

  const dispararAlertaCritico = async () => {
    const motivo = window.prompt('Motivo do alerta crítico (opcional):') ?? '';
    const rascunho = montarAlertaManual(selectedTracking, motivo);
    const { data, error } = await supabase
      .from('alerts')
      .insert({
        type: rascunho.type,
        severity: rascunho.severity,
        title: rascunho.title,
        message: rascunho.message,
        metadata: rascunho.metadata,
        driver_id: selectedTracking.driver_id || null,
        order_id: selectedTracking.order_id || null,
      })
      .select('id')
      .single();

    if (error || !data?.id) {
      logger.error('Falha ao disparar alerta crítico:', error);
      toast.error('Não foi possível disparar o alerta crítico.');
      return;
    }

    // Sem o job, o alerta existe só no painel; avisa o operador em vez de mentir.
    const { error: filaErro } = await supabase.rpc('add_job', {
      p_type: 'notification',
      p_payload: {
        alert_id: data.id,
        type: rascunho.type,
        severity: rascunho.severity,
        title: rascunho.title,
        message: rascunho.message,
        driver_id: selectedTracking.driver_id || null,
        order_id: selectedTracking.order_id || null,
      },
      p_priority: 9,
      p_max_attempts: 3,
      p_dedup_key: `notification:${data.id}`,
      p_metadata: { source: 'MapHUD' },
    });
    if (filaErro) {
      logger.error('Alerta crítico gravado, mas não enfileirado:', filaErro);
      toast.warning('Alerta registrado no painel, mas a notificação não saiu.');
      return;
    }
    toast.success('Alerta crítico disparado e notificado.');
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, x: 20, scale: 0.95 }}
        animate={{ opacity: 1, x: 0, scale: 1 }}
        exit={{ opacity: 0, x: 20, scale: 0.95 }}
        className="absolute top-6 right-20 z-20 pointer-events-auto"
      >
        <Card className="w-85 glass-card border-primary/20 bg-background/40 backdrop-blur-xl shadow-2xl overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary via-accent to-primary animate-pulse" />
          
          <div className="p-4 space-y-4">
            {/* Header Section */}
            <div className="flex items-center justify-between">
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-success animate-pulse" />
                  <span className="text-xs font-bold uppercase tracking-widest text-primary/80">Guardian Intelligence</span>
                </div>
                <h3 title={driverName} className="text-lg font-black tracking-tighter uppercase truncate max-w-[140px]">{driverName}</h3>
              </div>
              <div className="flex flex-col items-end gap-1">
                <Badge variant={selectedTracking.is_on_route ? 'success' : 'destructive'} className="text-xs h-4 font-black">
                  {selectedTracking.is_on_route ? 'ON ROUTE' : 'OFF ROUTE'}
                </Badge>
              </div>
            </div>

            {/* Quick Actions (Stage 10) */}
            <div className="grid grid-cols-3 gap-2 py-1">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="secondary" size="icon" className="h-9 w-full bg-primary/10 hover:bg-primary/20 border-primary/20" onClick={openStreetView} aria-label={t('map.actions.streetView')}>
                      <Eye className="w-4 h-4 text-primary" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent><p>Abrir Street View</p></TooltipContent>
                </Tooltip>
              </TooltipProvider>

              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="secondary" size="icon" className="h-9 w-full bg-success/10 hover:bg-success/20 border-success/20" onClick={sendWhatsApp} aria-label={t('map.actions.whatsapp')}>
                      <MessageSquare className="w-4 h-4 text-success" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent><p>Enviar WhatsApp</p></TooltipContent>
                </Tooltip>
              </TooltipProvider>

              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="secondary" size="icon" className="h-9 w-full bg-destructive/10 hover:bg-destructive/20 border-destructive/20" onClick={dispararAlertaCritico} aria-label={t('map.actions.criticalAlert')}>
                      <AlertTriangle className="w-4 h-4 text-destructive" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent><p>Disparar Alerta Crítico</p></TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>

            {/* Requested Feature: Route Deviation & Stopped Alerts */}
            {(offRoute || (stoppedTime && stoppedTime > (stoppedThreshold * 60))) && (
              <motion.div 
                initial={{ height: 0, opacity: 0, y: -10 }}
                animate={{ height: 'auto', opacity: 1, y: 0 }}
                className="bg-destructive/10 border border-destructive/20 rounded-lg p-3 flex flex-col gap-2 glow-destructive relative overflow-hidden"
              >
                <div className="absolute inset-0 bg-destructive/5 animate-pulse" />
                <div className="flex items-center gap-3 relative z-10">
                  <div className="relative">
                    <AlertTriangle className="w-5 h-5 text-destructive animate-bounce" />
                    <div className="absolute inset-0 bg-destructive blur-sm opacity-20 animate-pulse" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-destructive uppercase block">Alerta Crítico Guardian</span>
                      {stoppedTime && stoppedTime > (stoppedThreshold * 60) && (
                        <Badge variant="destructive" className="h-4 text-xs animate-pulse px-1 font-mono">
                          {Math.floor(stoppedTime / 60)}:{(stoppedTime % 60).toString().padStart(2, '0')}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs font-black text-foreground tracking-tight leading-tight uppercase italic">
                      {offRoute ? `DESVIO DE ROTA CRÍTICO (>${offRouteThreshold}M)` : `MOTORISTA PARADO HÁ ${Math.floor(stoppedTime! / 60)} MINUTOS`}
                    </p>
                  </div>
                </div>
                {offRoute && (
                  <div className="text-xs font-bold text-destructive/80 uppercase tracking-widest pl-8 relative z-10 italic">
                    Desvio de rota em andamento
                  </div>
                )}
              </motion.div>
            )}

            {/* Geofence Detection (Stage 13) */}
            {selectedTracking.order?.delivery_latitude && (
              (() => {
                const dist = Math.sqrt(
                  Math.pow(selectedTracking.current_latitude - selectedTracking.order.delivery_latitude, 2) + 
                  Math.pow(selectedTracking.current_longitude - selectedTracking.order.delivery_longitude!, 2)
                );
                const isNear = dist < (geofenceRadius / 100000);
                
                return isNear && (
                  <motion.div 
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="bg-success/20 border border-success/30 rounded-lg p-2.5 flex items-center gap-3"
                  >
                    <div className="w-8 h-8 rounded-full bg-success/30 flex items-center justify-center animate-pulse">
                      <Shield className="w-4 h-4 text-success" />
                    </div>
                    <div>
                      <span className="text-xs font-black text-success uppercase block">Geofence de Entrega</span>
                      <p className="text-xs font-bold text-foreground">MOTORISTA DENTRO DO RAIO DE ENTREGA</p>
                    </div>
                  </motion.div>
                );
              })()
            )}

            {/* Status Narrative (Stage 9: Excellence Insight) */}
            <div className="bg-primary/10 border border-primary/20 rounded-lg p-3 flex items-center gap-3 relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-16 h-16 bg-primary/5 rounded-full -mr-8 -mt-8 animate-pulse" />
              <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 border border-primary/30">
                <Navigation className="w-5 h-5 text-primary" />
              </div>
              <p className="text-xs leading-tight text-foreground/90 font-medium">
                <span className="font-black text-primary uppercase block mb-0.5">Relatório Guardian AI:</span> 
                {offRoute 
                  ? `Anomalia de trajetória detectada. Desvio acima de ${offRouteThreshold} m da rota prevista.`
                  : selectedTracking.is_on_route 
                    ? "Vetor de deslocamento otimizado. Sem anomalias críticas no quadrante atual."
                    : "Desvio de rota detectado em relação ao trajeto previsto."}
              </p>
            </div>

            {/* Telemetry Grid (Stage 5: High Precision HUD) */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-secondary/40 p-4 rounded-xl border border-white/10 relative overflow-hidden group hover:border-primary/50 transition-colors">
                <div className="absolute -right-4 -bottom-4 opacity-5 group-hover:opacity-10 transition-opacity">
                  <Zap className="w-16 h-16" />
                </div>
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Zap className="w-3.5 h-3.5 text-yellow-500" />
                  <span className="text-xs font-black tracking-widest uppercase opacity-70">Velocidade</span>
                </div>
                <div className="text-3xl font-black italic flex items-baseline gap-1 text-foreground">
                  {selectedTracking.speed || 0} 
                  <span className="text-xs font-bold not-italic opacity-40">KM/H</span>
                </div>
              </div>
              
              <div className="bg-secondary/40 p-4 rounded-xl border border-white/10 relative overflow-hidden group hover:border-primary/50 transition-colors">
                <div className="absolute -right-4 -bottom-4 opacity-5 group-hover:opacity-10 transition-opacity">
                  <Clock className="w-16 h-16" />
                </div>
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Clock className="w-3.5 h-3.5 text-primary" />
                  <span className="text-xs font-black tracking-widest uppercase opacity-70">Estimativa</span>
                </div>
                <div className="text-3xl font-black italic text-primary flex items-baseline gap-1">
                  {selectedTracking.eta_minutes || '--'} 
                  <span className="text-xs font-bold not-italic opacity-40 text-muted-foreground">MIN</span>
                  <span
                    className="ml-auto text-xs font-black not-italic tracking-tight text-muted-foreground/80"
                    title="Distancia ate a proxima parada"
                  >
                    {routeBadge.distance}
                  </span>
                  {selectedTracking.eta_minutes && etaOriginal && (
                    <div className="flex flex-col ml-2">
                      <Badge variant={selectedTracking.eta_minutes > etaOriginal ? "destructive" : "success"} className="text-xs h-4 px-1 animate-pulse">
                        {selectedTracking.eta_minutes > etaOriginal ? `+${selectedTracking.eta_minutes - etaOriginal}M ATRASO` : `${etaOriginal - selectedTracking.eta_minutes}M ADIANTO`}
                        {trend === 'worsening' ? ' ↗' : trend === 'improving' ? ' ↘' : ''}
                      </Badge>
                      <div className="flex items-center gap-1">
                        <span className={`text-xs font-black uppercase ${trend === 'improving' ? 'text-success' : trend === 'worsening' ? 'text-destructive' : 'text-muted-foreground'}`}>
                          Trend: {trend === 'improving' ? 'MELHORANDO' : trend === 'worsening' ? 'PIORANDO' : 'ESTÁVEL'}
                        </span>
                        <span className={`text-xs font-black ${selectedTracking.eta_minutes > etaOriginal ? 'text-destructive' : 'text-success'}`}>
                          ({Math.abs(Math.round(((selectedTracking.eta_minutes - etaOriginal) / etaOriginal) * 100))}%)
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Health Indicators */}
            <div className="space-y-3 bg-black/20 p-3 rounded-lg border border-white/5">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    {pingParado ? <AlertTriangle className="w-3 h-3" /> : <Wifi className="w-3 h-3" />}
                    <span className="uppercase tracking-tighter">Ultimo sinal de GPS</span>
                  </div>
                  <span className={pingParado ? 'text-destructive' : 'text-success'}>
                    {idadePingS === null ? '--' : idadePingS < 60 ? `${idadePingS}s` : `${Math.floor(idadePingS / 60)}min`}
                  </span>
                </div>
                {pingParado && (
                  <p className="text-xs leading-tight text-destructive">
                    Sem atualizacao ha mais de {Math.floor(PING_ALERTA_S / 60)} minutos — a posicao em tela pode estar atrasada.
                  </p>
                )}
              </div>
              
              {/* Risk Analysis (Stage 4/6) */}
              <div className="pt-2 border-t border-white/5">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Shield className={`w-3 h-3 ${riskLevel === 'Baixo' ? 'text-success' : 'text-destructive'}`} />
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-tighter">Nível de Risco Contextual</span>
                  </div>
                  <span className={`text-xs font-black ${riskLevel === 'Baixo' ? 'text-success' : 'text-destructive'}`}>
                    {riskLevel.toUpperCase()}
                  </span>
                </div>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => (
                    <div 
                      key={i} 
                      className={`h-1 flex-1 rounded-full ${
                        i <= (riskLevel === 'Baixo' ? 2 : 8) 
                        ? (riskLevel === 'Baixo' ? 'bg-success' : 'bg-destructive') 
                        : 'bg-secondary'
                      } ${riskLevel !== 'Baixo' && i <= 8 ? 'animate-pulse' : ''}`} 
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Micro-telemetry (Precision Step) */}
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-4">
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Latência</span>
                  <span className="text-xs font-black font-mono text-success">14MS</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Bearing</span>
                  <span className="text-xs font-black font-mono">{selectedTracking.heading || 0}°</span>
                </div>
              </div>
              <div className="flex flex-col items-end">
                <span className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Last Update</span>
                <span className="text-xs font-black font-mono">AGORA</span>
              </div>
            </div>

            {/* Coordinates Footer */}
            <div className="pt-1 flex items-center justify-between">
              <div className="flex items-center gap-1 font-mono text-xs text-muted-foreground bg-black/30 px-2 py-1 rounded border border-white/5">
                <Navigation className="w-2 h-2" />
                {selectedTracking.current_latitude.toFixed(6)}, {selectedTracking.current_longitude.toFixed(6)}
              </div>
              <Button variant="ghost" size="sm" className="h-6 text-xs font-bold uppercase hover:bg-white/5" onClick={() => openExternal(`https://www.google.com/maps/search/?api=1&query=${selectedTracking.current_latitude},${selectedTracking.current_longitude}`)}>
                Maps <ExternalLink className="w-2 h-2 ml-1" />
              </Button>
            </div>
          </div>
        </Card>
      </motion.div>
    </AnimatePresence>
  );
}
