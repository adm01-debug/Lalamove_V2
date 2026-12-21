import { Button } from '@/components/ui/button';
import { EyeOff } from 'lucide-react';
import { MapHistoryPanel } from '../MapHistoryPanel';
import { MapProviderSelector } from '../MapProviderSelector';

type HistoryEvent = React.ComponentProps<typeof MapHistoryPanel>['history'];
type HistoryTarget = { driverId: string; orderId: string; driverName: string };

interface LiveMapOverlaysProps {
  showControls: boolean;
  firstCoords: { lat: number; lng: number } | null;
  showHistoryFor: HistoryTarget | null;
  history: HistoryEvent;
  historyLoading: boolean;
  onCloseHistory: () => void;
  onPlaybackUpdate: (lat: number, lng: number, heading: number) => void;
  selectedId: string | null;
  onClearSelection: () => void;
}

/**
 * Etapa 168: sobreposicoes do LiveMap — seletor de provedor, painel de historico
 * com playback e botao de limpar selecao.
 */
export function LiveMapOverlays({
  showControls,
  firstCoords,
  showHistoryFor,
  history,
  historyLoading,
  onCloseHistory,
  onPlaybackUpdate,
  selectedId,
  onClearSelection,
}: LiveMapOverlaysProps) {
  return (
    <>
      {showControls && (
        <div className="absolute top-6 right-6 z-30 pointer-events-none">
          <MapProviderSelector externalCoords={firstCoords} />
        </div>
      )}
      {showHistoryFor && (
        <MapHistoryPanel
          show={!!showHistoryFor}
          driverName={showHistoryFor?.driverName || ''}
          history={history}
          loading={historyLoading}
          onClose={onCloseHistory}
          onPlaybackUpdate={onPlaybackUpdate}
        />
      )}
      {selectedId && (
        <div className="absolute bottom-6 right-6 z-20 flex gap-2">
          <Button
            variant="destructive"
            size="sm"
            className="shadow-xl glass-card animate-in slide-in-from-right-5"
            onClick={onClearSelection}
          >
            <EyeOff aria-hidden="true" className="w-4 h-4 mr-2" />
            Limpar Seleção
          </Button>
        </div>
      )}
    </>
  );
}
