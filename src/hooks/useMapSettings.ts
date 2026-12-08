import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/utils/logger';

export type MarkerDensity = 'comfortable' | 'compact';

export type MapProvider =
  | 'mapbox-dark'
  | 'mapbox-sat'
  | 'osm'
  | 'esri-sat'
  | 'google-roadmap'
  | 'google-hybrid'
  | 'google-3d';

interface MapSettingsState {
  offRouteThreshold: number; // meters
  stoppedThreshold: number; // minutes
  geofenceRadius: number; // meters
  markerDensity: MarkerDensity; // visual density of driver markers
  preferredProvider: MapProvider;
  // Valores do usuario sem override de contexto (restaurados ao sair de um contexto)
  baseSettings: { offRouteThreshold: number; stoppedThreshold: number; geofenceRadius: number };

  
  // Persistence by context (region/type)
  contextSettings: Record<string, {
    offRouteThreshold?: number;
    stoppedThreshold?: number;
    geofenceRadius?: number;
  }>;

  setMarkerDensity: (value: MarkerDensity) => void;
  setPreferredProvider: (value: MapProvider) => void;
  setOffRouteThreshold: (value: number) => void;
  setStoppedThreshold: (value: number) => void;
  setGeofenceRadius: (value: number) => void;
  
  // Context-specific actions
  saveContextSettings: (contextKey: string) => Promise<void>;
  loadContextSettings: (contextKey: string) => Promise<void>;
  resetToDefaults: () => void;
  /** Restaura o que o usuario escolheu, sem override de contexto aplicado. */
  restoreBaseSettings: () => void;
}

export const useMapSettings = create<MapSettingsState>()(
  persist(
    (set, get) => ({
      offRouteThreshold: 500,
      stoppedThreshold: 15,
      geofenceRadius: 300,
      markerDensity: 'comfortable',
      preferredProvider: 'mapbox-dark',
      baseSettings: { offRouteThreshold: 500, stoppedThreshold: 15, geofenceRadius: 300 },
      contextSettings: {},

      setOffRouteThreshold: (value: number) => set(state => ({
        offRouteThreshold: value,
        baseSettings: { ...state.baseSettings, offRouteThreshold: value },
      })),
      setStoppedThreshold: (value: number) => set(state => ({
        stoppedThreshold: value,
        baseSettings: { ...state.baseSettings, stoppedThreshold: value },
      })),
      setGeofenceRadius: (value: number) => set(state => ({
        geofenceRadius: value,
        baseSettings: { ...state.baseSettings, geofenceRadius: value },
      })),
      setMarkerDensity: (value: MarkerDensity) => set({ markerDensity: value }),
      setPreferredProvider: (value: MapProvider) => set({ preferredProvider: value }),

      saveContextSettings: async (contextKey: string) => {
        try {
          const { offRouteThreshold, stoppedThreshold, geofenceRadius } = get();
          const { data: { user }, error: authError } = await supabase.auth.getUser();
          
          if (authError) throw authError;
          if (!user) throw new Error('User not authenticated');

          const { error } = await supabase
            .from('map_settings_overrides')
            .upsert({
              user_id: user.id,
              context_key: contextKey,
              off_route_threshold: offRouteThreshold,
              stopped_threshold: stoppedThreshold,
              geofence_radius: geofenceRadius
            }, { onConflict: 'user_id,context_key' });

          if (error) throw error;

          set(state => ({
            contextSettings: {
              ...state.contextSettings,
              [contextKey]: { offRouteThreshold, stoppedThreshold, geofenceRadius }
            },
            baseSettings: contextKey === 'default'
              ? { offRouteThreshold, stoppedThreshold, geofenceRadius }
              : state.baseSettings,
          }));
        } catch (error) {
          logger.error('Error saving context settings:', error instanceof Error ? error : undefined);
          throw error;
        }
      },

      loadContextSettings: async (contextKey: string) => {
        try {
          const { data: { user } } = await supabase.auth.getUser();
          if (!user) {
            logger.error('Error loading context settings: user not authenticated');
            return;
          }

          const { data, error } = await supabase
            .from('map_settings_overrides')
            .select('context_key,created_at,geofence_radius,id,off_route_threshold,stopped_threshold,updated_at,user_id')
            .eq('context_key', contextKey)
            .eq('user_id', user.id)
            .maybeSingle();

          if (error) throw error;

          if (data) {
            set({
              offRouteThreshold: data.off_route_threshold ?? 500,
              stoppedThreshold: data.stopped_threshold ?? 15,
              geofenceRadius: data.geofence_radius ?? 300,
            });
          } else {
            get().restoreBaseSettings();
          }
        } catch (error) {
          logger.error('Error loading context settings:', error instanceof Error ? error : undefined);
          throw error;
        }
      },

      resetToDefaults: () => set({
        offRouteThreshold: 500,
        stoppedThreshold: 15,
        geofenceRadius: 300,
        baseSettings: { offRouteThreshold: 500, stoppedThreshold: 15, geofenceRadius: 300 },
      }),

      restoreBaseSettings: () => set(state => ({ ...state.baseSettings })),
    }),
    {
      name: 'map-settings-storage',
    }
  )
);
