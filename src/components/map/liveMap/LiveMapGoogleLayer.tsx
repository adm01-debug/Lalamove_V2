import { GoogleMapsCanvas } from '../GoogleMapsCanvas';
import { Google3DCanvas } from '../Google3DCanvas';
import { useMapSettings } from '@/hooks/useMapSettings';
import type { VehicleFilter, StatusFilter } from '../types';

interface LiveMapGoogleLayerProps {
  isGoogleActive: boolean;
  isGoogle3D: boolean;
  initialCenter: [number, number];
  initialZoom: number;
  googleMapTypeId: 'roadmap' | 'hybrid';
  vehicleFilter: VehicleFilter;
  statusFilter: StatusFilter;
  onSelect: (id: string | null) => void;
}

/** Etapa 168: camada Google (2D/3D) sobreposta ao canvas Mapbox escondido. */
export function LiveMapGoogleLayer({
  isGoogleActive,
  isGoogle3D,
  initialCenter,
  initialZoom,
  googleMapTypeId,
  vehicleFilter,
  statusFilter,
  onSelect,
}: LiveMapGoogleLayerProps) {
  if (!isGoogleActive) return null;

  return (
    <div className="absolute inset-0 z-[5]">
      {isGoogle3D ? (
        <Google3DCanvas
          initialCenter={initialCenter}
          vehicleFilter={vehicleFilter}
          statusFilter={statusFilter}
          onFallback={() => useMapSettings.getState().setPreferredProvider('google-hybrid')}
        />
      ) : (
        <GoogleMapsCanvas
          initialCenter={initialCenter}
          initialZoom={initialZoom}
          mapTypeId={googleMapTypeId}
          vehicleFilter={vehicleFilter}
          statusFilter={statusFilter}
          onSelect={onSelect}
        />
      )}
    </div>
  );
}
