import { useTranslation } from 'react-i18next';
import {
  Target,
  Layers,
  Map as MapIcon,
  TrafficCone,
  Crosshair,
  Shield,
  Settings,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

interface LiveMapControlBarProps {
  showSettings: boolean;
  onToggleSettings: () => void;
  mapStyle: 'dark-v11' | 'satellite-streets-v12';
  onChangeMapStyle: (style: 'dark-v11' | 'satellite-streets-v12') => void;
  showTraffic: boolean;
  onToggleTraffic: () => void;
  isFollowing: boolean;
  onToggleFollowing: () => void;
  focusMode: boolean;
  onToggleFocusMode: () => void;
  hasSelection: boolean;
  onRescanNetwork: () => void;
}

/** Etapa 168: barra inferior de controles do mapa (estilo, trafego, seguir, foco, rescan). */
export function LiveMapControlBar({
  showSettings,
  onToggleSettings,
  mapStyle,
  onChangeMapStyle,
  showTraffic,
  onToggleTraffic,
  isFollowing,
  onToggleFollowing,
  focusMode,
  onToggleFocusMode,
  hasSelection,
  onRescanNetwork,
}: LiveMapControlBarProps) {
  const { t } = useTranslation();

  return (
    <div className="absolute bottom-10 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3">
      {/* Control Overlays */}
      <div className="bg-background/60 backdrop-blur-2xl border border-white/10 p-1.5 rounded-full shadow-2xl flex items-center gap-1 pointer-events-auto">
        <Button
          variant="ghost"
          size="icon"
          className={`h-10 w-10 rounded-full transition-all duration-300 ${showSettings ? 'text-primary bg-primary/10' : 'text-muted-foreground'} hover:bg-foreground/5`}
          onClick={onToggleSettings}
          aria-label={t('map.actions.settings')}
          aria-pressed={showSettings}
        >
          <Settings aria-hidden="true" className="w-5 h-5" />
        </Button>
        <div className="w-px h-6 bg-foreground/10 mx-1" />
        <Button
          variant="ghost"
          size="icon"
          className={`h-10 w-10 rounded-full transition-all duration-300 ${mapStyle === 'dark-v11' ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/20 scale-110' : 'hover:bg-foreground/5'}`}
          onClick={() => onChangeMapStyle('dark-v11')}
          aria-label={t('map.actions.styleDark')}
          aria-pressed={mapStyle === 'dark-v11'}
        >
          <MapIcon aria-hidden="true" className="w-5 h-5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className={`h-10 w-10 rounded-full transition-all duration-300 ${mapStyle === 'satellite-streets-v12' ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/20 scale-110' : 'hover:bg-foreground/5'}`}
          onClick={() => onChangeMapStyle('satellite-streets-v12')}
          aria-label={t('map.actions.styleSatellite')}
          aria-pressed={mapStyle === 'satellite-streets-v12'}
        >
          <Layers aria-hidden="true" className="w-5 h-5" />
        </Button>
        <div className="w-px h-6 bg-foreground/10 mx-1" />
        <Button
          variant="ghost"
          size="icon"
          className={`h-10 w-10 rounded-full transition-all duration-300 ${showTraffic ? 'text-primary' : 'text-muted-foreground'} hover:bg-foreground/5`}
          onClick={onToggleTraffic}
          aria-label={t('map.actions.traffic')}
          aria-pressed={showTraffic}
        >
          <TrafficCone aria-hidden="true" className="w-5 h-5" />
        </Button>
        <div className="w-px h-6 bg-foreground/10 mx-1" />
        <Button
          variant="ghost"
          size="icon"
          className={`h-10 w-10 rounded-full transition-all duration-300 ${isFollowing ? 'text-primary' : 'text-muted-foreground'} hover:bg-foreground/5`}
          onClick={onToggleFollowing}
          disabled={!hasSelection}
          aria-label={t('map.actions.followDriver')}
          aria-pressed={isFollowing}
        >
          <Target aria-hidden="true" className={`w-5 h-5 ${isFollowing ? 'animate-pulse' : ''}`} />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className={`h-10 w-10 rounded-full transition-all duration-300 ${focusMode ? 'text-primary' : 'text-muted-foreground'} hover:bg-foreground/5`}
          onClick={onToggleFocusMode}
          disabled={!hasSelection}
          aria-label={t('map.actions.focusDriver')}
          aria-pressed={focusMode}
        >
          <Shield aria-hidden="true" className="w-5 h-5" />
        </Button>
      </div>

      <Button
        variant="secondary"
        className="h-12 px-6 rounded-full glass-card border-white/10 font-black italic uppercase tracking-tighter text-xs shadow-2xl pointer-events-auto hover:scale-105 active:scale-95 transition-all"
        onClick={onRescanNetwork}
      >
        <Crosshair aria-hidden="true" className="w-4 h-4 mr-2 text-primary" />
        Rescan Network
      </Button>
    </div>
  );
}
