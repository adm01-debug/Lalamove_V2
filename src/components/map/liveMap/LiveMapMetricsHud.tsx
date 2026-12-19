import { Activity, Zap, Compass } from 'lucide-react';
import type { TrackingData } from '../hooks/useTrackingData';

interface LiveMapMetricsHudProps {
  trackingData: TrackingData[];
  offRouteAlerts: ReadonlySet<string>;
  stoppedAlerts: ReadonlyMap<string, number>;
}

/** Etapa 168: HUD de metricas globais do mapa (ativos, alertas, velocidade media, parados). */
export function LiveMapMetricsHud({
  trackingData,
  offRouteAlerts,
  stoppedAlerts,
}: LiveMapMetricsHudProps) {
  return (
    <div className="absolute top-6 left-6 z-20 flex flex-col gap-3 pointer-events-none">
      {/* Top Left HUD - Global Metrics */}
      <div className="bg-background/40 backdrop-blur-xl border border-white/10 p-4 rounded-xl shadow-2xl pointer-events-auto">
        <div className="flex items-center gap-3 mb-3">
          <div className="p-2 bg-primary/20 rounded-lg">
            <Activity aria-hidden="true" className="w-5 h-5 text-primary animate-pulse" />
          </div>
          <div>
            <p className="text-xs font-black text-primary/60 uppercase tracking-widest">
              Global Status
            </p>
            <h4 className="text-sm font-black text-foreground tracking-tighter uppercase italic">
              Control Center
            </h4>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs font-bold text-muted-foreground uppercase mb-1">Ativos</p>
            <p className="text-xl font-black italic">
              {String(trackingData.length).padStart(2, '0')}
            </p>
          </div>
          <div>
            <p className="text-xs font-bold text-muted-foreground uppercase mb-1">Alertas</p>
            <p className="text-xl font-black italic text-destructive">
              {String(offRouteAlerts.size + stoppedAlerts.size).padStart(2, '0')}
            </p>
          </div>
        </div>
      </div>

      <div className="bg-background/40 backdrop-blur-xl border border-white/10 p-3 rounded-xl shadow-2xl pointer-events-auto flex items-center gap-4">
        <div className="flex items-center gap-2" title="Velocidade média da frota ativa">
          <Zap aria-hidden="true" className="w-4 h-4 text-sky-400" />
          <span className="text-xs font-black italic tracking-tighter">
            {(() => {
              const moving = trackingData.filter((t) => (t.speed ?? 0) > 0);
              if (moving.length === 0) return '—';
              const avg = moving.reduce((s, t) => s + (t.speed ?? 0), 0) / moving.length;
              return `${Math.round(avg)} KM/H`;
            })()}
          </span>
        </div>
        <div className="w-px h-4 bg-foreground/10" />
        <div className="flex items-center gap-2" title="Motoristas parados no momento">
          <Compass aria-hidden="true" className="w-4 h-4 text-slate-300" />
          <span className="text-xs font-black italic tracking-tighter">
            {String(stoppedAlerts.size).padStart(2, '0')} PARADOS
          </span>
        </div>
      </div>
    </div>
  );
}
