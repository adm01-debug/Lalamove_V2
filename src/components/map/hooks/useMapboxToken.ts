import { logger } from '@/utils/logger';
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

/** Mensagem para o operador, distinguindo sessão vencida de token não configurado. */
function mensagemDeFalha(status: number | undefined): string {
  if (status === 401 || status === 403) return 'Sessão expirada — entre novamente para carregar o mapa';
  if (status === 0 || status === undefined || status >= 500) return 'Servidor do mapa indisponível';
  return 'Token Mapbox não configurado';
}

/** Só vale nova tentativa quando a falha é transitória: 401/403 não melhora sozinho. */
function valeTentarDeNovo(status: number | undefined): boolean {
  return status === 0 || status === undefined || status >= 500;
}

export function useMapboxToken() {
  const [mapboxToken, setMapboxToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Sem isto o LiveMap não distingue "ainda buscando" de "não vai haver token".
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const fetchToken = async () => {
      try {
        let status: number | undefined;
        for (let tentativa = 0; tentativa < 3; tentativa++) {
          const { data, error } = await supabase.functions.invoke('get-mapbox-token');
          if (cancelled) return;
          if (!error) {
            if (data?.token && !data.token.includes('placeholder')) {
              setMapboxToken(data.token);
            } else {
              setError('Token Mapbox não configurado');
            }
            setLoading(false);
            return;
          }
          status = (error as { context?: { status?: number } }).context?.status;
          if (!valeTentarDeNovo(status) || tentativa === 2) break;
          await new Promise((r) => setTimeout(r, 300 * (tentativa + 1)));
          if (cancelled) return;
        }
        if (cancelled) return;
        setError(mensagemDeFalha(status));
        setLoading(false);
      } catch (err) {
        if (cancelled) return;
        setError('Token Mapbox não disponível');
        setLoading(false);
      }
    };
    fetchToken();
    return () => {
      cancelled = true;
    };
  }, []);

  return { mapboxToken, error, loading };
}
