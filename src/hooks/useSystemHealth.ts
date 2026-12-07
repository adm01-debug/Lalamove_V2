import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { qk } from '@/lib/queryKeys';

interface SystemHealth {
  frontend: 'ok' | 'down';
  database: 'ok' | 'down';
  functions: 'ok' | 'down';
  realtime: 'ok' | 'down';
  fnLatency: number;
  realtimeConnections: number;
}

export const useSystemHealth = () => {
  return useQuery({
    queryKey: qk.systemHealth.all(),
    queryFn: async (): Promise<SystemHealth> => {
      const frontendStatus = 'ok';
      
      const { error: dbError } = await supabase
        .from('drivers')
        .select('id')
        .limit(1);
      
      const databaseStatus = dbError ? 'down' : 'ok';
      
      const fnStart = Date.now();
      let functionsStatus: 'ok' | 'down' = 'ok';
      try {
        // Etapa 047: HEAD nao executava a edge — o gateway de functions responde
        // ao preflight sem invoca-la — e com verify_jwt=true voltava 401, que o
        // codigo tratava como 'ok'. Agora o painel usa o healthCheck, que de fato
        // roda a function e nao devolve o token.
        const { error } = await supabase.functions.invoke('get-mapbox-token', {
          body: { healthCheck: true },
        });
        functionsStatus = error ? 'down' : 'ok';
      } catch {
        functionsStatus = 'down';
      }
      const fnLatency = Date.now() - fnStart;
      
      const channels = supabase.getChannels();
      const realtimeStatus = channels.length > 0 ? 'ok' : 'down';
      
      return {
        frontend: frontendStatus,
        database: databaseStatus,
        functions: functionsStatus,
        realtime: realtimeStatus,
        fnLatency,
        realtimeConnections: channels.length
      };
    },
    // Etapa 93: o health check nao pode virar uma chamada de 30 em 30 s a edge
    // do token; 60 s mantem o painel util e corta metade das invocacoes.
    refetchInterval: 60000,
    refetchIntervalInBackground: false,
  });
};
