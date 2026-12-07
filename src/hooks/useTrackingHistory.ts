import { logger } from '@/utils/logger';
import { useState, useCallback, useRef, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface TrackingEvent {
  id: string;
  order_id: string | null;
  driver_id: string | null;
  latitude: number;
  longitude: number;
  heading: number | null;
  speed: number | null;
  created_at: string;
  event_type: string | null;
}

interface UseTrackingHistoryReturn {
  history: TrackingEvent[];
  loading: boolean;
  error: string | null;
  fetchHistory: (driverId: string, orderId?: string, limit?: number) => Promise<void>;
  clearHistory: () => void;
}

export function useTrackingHistory(): UseTrackingHistoryReturn {
  const [history, setHistory] = useState<TrackingEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Etapa 224: o mapa dispara `show-driver-history` a cada clique. Abrindo o
  // motorista A e logo o B, a resposta de A (ate 200 pontos) podia chegar por
  // ultimo e sobrescrever a do B — painel com o nome de B e o trajeto de A. So a
  // requisicao corrente escreve estado; a obsoleta descarta tudo, inclusive o
  // setLoading(false), que apagaria o carregamento da nova.
  const requestIdRef = useRef(0);

  const fetchHistory = useCallback(async (driverId: string, orderId?: string, limit: number = 100) => {
    const requestId = ++requestIdRef.current;
    const aindaCorrente = () => requestIdRef.current === requestId;

    setLoading(true);
    setError(null);

    try {
      let query = supabase
        .from('tracking_events')
        .select('created_at,driver_id,event_type,heading,id,latitude,longitude,metadata,order_id,speed')
        .eq('driver_id', driverId)
        .order('created_at', { ascending: true })
        .limit(limit);

      if (orderId) {
        query = query.eq('order_id', orderId);
      }

      const { data, error: fetchError } = await query;
      if (!aindaCorrente()) return;

      if (fetchError) {
        throw fetchError;
      }

      setHistory(data || []);
    } catch (err) {
      if (!aindaCorrente()) return;
      logger.error('Error fetching tracking history:', err);
      setError('Erro ao buscar histórico de rastreamento');
      setHistory([]);
    } finally {
      if (aindaCorrente()) setLoading(false);
    }
  }, []);

  const clearHistory = useCallback(() => {
    // Invalida requisicao em voo: sem isso ela repovoaria o historico recem-limpo.
    requestIdRef.current += 1;
    setHistory([]);
    setError(null);
    setLoading(false);
  }, []);

  useEffect(() => () => { requestIdRef.current += 1; }, []);

  return {
    history,
    loading,
    error,
    fetchHistory,
    clearHistory,
  };
}
