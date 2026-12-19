import { Loader2 } from 'lucide-react';

/** Etapa 168: overlay de carregamento do basemap Mapbox. */
export function LiveMapLoadingOverlay({ show }: { show: boolean }) {
  if (!show) return null;

  return (
    <div className="absolute inset-0 z-50 bg-background/80 backdrop-blur-md flex flex-col items-center justify-center">
      {/* Loading Overlay */}
      <div className="relative">
        <div className="w-16 h-16 border-4 border-primary/20 rounded-full animate-ping" />
        <div className="absolute inset-0 flex items-center justify-center">
          <Loader2 aria-hidden="true" className="w-8 h-8 text-primary animate-spin" />
        </div>
      </div>
      <p className="mt-4 text-xs font-black uppercase tracking-[0.3em] text-primary/60 animate-pulse">
        Establishing Satellite Link...
      </p>
    </div>
  );
}
