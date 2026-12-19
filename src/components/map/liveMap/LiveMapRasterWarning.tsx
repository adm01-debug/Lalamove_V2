import { Shield } from 'lucide-react';

interface LiveMapRasterWarningProps {
  show: boolean;
  onDismiss: () => void;
}

/** Etapa 168: aviso de tiles recusados pelo provedor raster gratuito. */
export function LiveMapRasterWarning({ show, onDismiss }: LiveMapRasterWarningProps) {
  if (!show) return null;

  return (
    <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-40 max-w-md rounded-lg glass-card border border-warning/40 px-4 py-3 text-xs">
      {/* Provedor raster gratuito recusou os tiles: o basemap Mapbox já cobre a tela. */}
      <div className="flex items-start gap-2">
        <Shield aria-hidden="true" className="w-4 h-4 mt-0.5 shrink-0 text-warning" />
        <div className="flex-1">
          <p className="font-semibold">Provedor de mapa indisponível</p>
          <p className="text-muted-foreground mt-0.5">
            Os tiles do provedor grátis não carregaram e o mapa voltou ao estilo Mapbox.
          </p>
        </div>
        <button
          type="button"
          className="text-muted-foreground hover:text-foreground"
          aria-label="Fechar aviso"
          onClick={onDismiss}
        >
          ×
        </button>
      </div>
    </div>
  );
}
