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
  checkBitrix24API,
  checkEvolutionAPI,
  checkMapboxAPI,
  getOverallStatus,
} from './healthChecks';
import { qk } from '@/lib/queryKeys';

export type { HealthStatus, ComponentHealth, ExternalAPIHealth, SystemHealth } from './healthChecks';

export const useSystemHealthExpanded = (refetchInterval = 30000) => {
  return useQuery({
    queryKey: qk.systemHealthExpanded.all(),
    queryFn: async (): Promise<SystemHealth> => {
      logger.debug('Running system health check');
      
      const [
        database, edgeFunctions, realtime, cache, queue,
        lalamove, bitrix24, evolution, mapbox,
      ] = await Promise.all([
        checkDatabase(), checkEdgeFunctions(), checkRealtime(),
        checkCache(), checkQueue(),
        checkLalamoveAPI(), checkBitrix24API(), checkEvolutionAPI(), checkMapboxAPI(),
      ]);
      
      const frontend: ComponentHealth = {
        status: 'ok', latency: 0, message: 'Frontend running',
        lastChecked: new Date().toISOString(),
      };
      
      const health = {
        frontend, database, edgeFunctions, realtime, cache, queue,
        externalAPIs: { lalamove, bitrix24, evolutionApi: evolution, mapbox },
      };
      
      return { overall: getOverallStatus(health), ...health };
    },
    refetchInterval,
    staleTime: refetchInterval / 2,
  });
};
