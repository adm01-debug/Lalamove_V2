import { logger } from '@/utils/logger';
import { useQuery } from '@tanstack/react-query';
import {
  type SystemHealth,
  type ComponentHealth,
  checkDatabase,
  checkEdgeFunctions,
  checkRealtime,
  checkCache,
  checkQueue,
  checkLalamoveAPI,
  checkCadastrosExternosAPI,
  checkEvolutionAPI,
  checkMapboxAPI,
  comCacheDeSonda,
  getOverallStatus,
} from './healthChecks';
import { qk } from '@/lib/queryKeys';

export type { HealthStatus, ComponentHealth, ExternalAPIHealth, SystemHealth } from './healthChecks';

export const useSystemHealthExpanded = (refetchInterval = 60000) => {
  return useQuery({
    queryKey: qk.systemHealthExpanded.all(),
    queryFn: async (): Promise<SystemHealth> => {
      logger.debug('Running system health check');
      
      const [
        database, edgeFunctions, realtime, cache, queue,
        lalamove, cadastrosExternos, evolution, mapbox,
      ] = await Promise.all([
        checkDatabase(), checkRealtime(), checkCache(), checkQueue(),
        // Sondas que gastam requisicao de terceiro passam pelo cache (FE-093):
        // as de banco/realtime sao locais e rodam em todo ciclo.
        comCacheDeSonda('edge-functions', checkEdgeFunctions),
        comCacheDeSonda('api:lalamove', checkLalamoveAPI),
        comCacheDeSonda('api:cadastros-externos', checkCadastrosExternosAPI),
        comCacheDeSonda('api:evolution', checkEvolutionAPI),
        comCacheDeSonda('api:mapbox', checkMapboxAPI),
      ]);
      
      const frontend: ComponentHealth = {
        status: 'ok', latency: 0, message: 'Frontend running',
        lastChecked: new Date().toISOString(),
      };
      
      const health = {
        frontend, database, edgeFunctions, realtime, cache, queue,
        externalAPIs: { lalamove, cadastrosExternos, evolutionApi: evolution, mapbox },
      };
      
      return { overall: getOverallStatus(health), ...health };
    },
    refetchInterval,
    staleTime: refetchInterval / 2,
  });
};
