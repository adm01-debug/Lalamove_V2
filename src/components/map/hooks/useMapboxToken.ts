import { logger } from '@/utils/logger';
import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

/** 401/403 = sessao expirada; o retry nao resolve, precisa novo login. */
function mensagemDoErro(status: number | undefined): string {
  if (status === 401 || status === 403) {
    return 'Sessão expirada para carregar o mapa. Recarregue a página e entre novamente.';
  }
  return 'Mapa não pôde ser carregado agora (serviço de token indisponível).';
}

export function useMapboxToken() {
  const [mapboxToken, setMapboxToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** true enquanto busca o token; false assim que a resposta chega (com ou sem sucesso). */
  const [loading, setLoading] = useState(true);
  const montado = useRef(true);

  useEffect(() => {
    montado.current = true;
    let cancelled = false;

    const buscar = async (tentativa: number): Promise<void> => {
      try {
        const { data, error: erroInvocacao } = await supabase.functions.invoke('get-mapbox-token');
        if (cancelled) return;

        if (erroInvocacao) {
          // O FunctionsHttpError traz status em `context`; sem status tratamos como
          // falha transitoria e tentamos de novo (no maximo 2 vezes).
          const status = (erroInvocacao as { context?: { status?: number } }).context?.status;
          const transitorio = status === undefined || status >= 500;
          logger.warn('[useMapboxToken] falha ao buscar token', { status, tentativa });
          if (transitorio && tentativa < 2) {
            await new Promise((r) => setTimeout(r, 500 * (tentativa + 1)));
            if (cancelled) return;
            return buscar(tentativa + 1);
          }
          // Antes: `return` silencioso. Com token nulo e error nulo o LiveMap ficava
          // no spinner para sempre ("Establishing Satellite Link...").
          setError(mensagemDoErro(status));
          return;
        }

        if (data?.token && !data.token.includes('placeholder')) {
          setMapboxToken(data.token);
        } else {
          setError('Token Mapbox não configurado');
        }
      } catch (err) {
        if (cancelled) return;
        logger.warn('[useMapboxToken] exceção ao buscar token', err);
        setError('Token Mapbox não disponível');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void buscar(0);
    return () => {
      cancelled = true;
      montado.current = false;
    };
  }, []);

  return { mapboxToken, error, loading };
}