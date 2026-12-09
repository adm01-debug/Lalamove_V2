// ============================================================================
// web-vitals - normalizacao do payload enviado pelo navegador.
//
// O beacon chega sem JWT (verify_jwt = false): qualquer visitante do site pode
// postar. Duas consequencias para o codigo:
//  1. o corpo tem limite DURO de tamanho, senao uma requisicao grande vira
//     custo de banda e de escrita;
//  2. nao se grava `page` com query string: a URL do Lalamove carrega id de
//     pedido e filtro de operacao, que nao devem entrar num painel de
//     performance (e podem ser token de magic link em outro contexto).
//
// Regra de ouro: nada aqui confia no corpo alem dos campos validados pelo
// contrato (`_shared/schemas.ts`).
// ============================================================================

export const MAX_BODY_BYTES = 4096;
export const LIMITE_POR_IP = 60;
export const JANELA_LIMITE_MS = 60_000;

export interface MetricaVital {
  name: 'LCP' | 'INP' | 'CLS' | 'FCP' | 'TTFB';
  value: number;
  rating: 'good' | 'needs-improvement' | 'poor';
  id: string;
  delta?: number;
  navigationType?: string;
  page: string;
  connection?: string;
}

export interface LinhaWebVital {
  metric: MetricaVital['name'];
  value: number;
  rating: MetricaVital['rating'];
  metric_id: string;
  delta: number | null;
  navigation_type: string | null;
  page: string;
  connection: string | null;
}

/** Caminho puro: sem query string, sem fragmento, sempre comecando em `/`. */
export function normalizarPagina(pagina: string): string {
  const semQuery = pagina.split(/[?#]/)[0] ?? '';
  const caminho = semQuery.startsWith('/') ? semQuery : `/${semQuery}`;
  return caminho.slice(0, 200) || '/';
}

/** Traduz a metrica validada na linha da tabela `public.web_vitals`. */
export function linhaDaMetrica(metrica: MetricaVital): LinhaWebVital {
  return {
    metric: metrica.name,
    value: metrica.value,
    rating: metrica.rating,
    metric_id: metrica.id.slice(0, 64),
    delta: typeof metrica.delta === 'number' && Number.isFinite(metrica.delta)
      ? metrica.delta
      : null,
    navigation_type: metrica.navigationType ? metrica.navigationType.slice(0, 32) : null,
    page: normalizarPagina(metrica.page),
    connection: metrica.connection ? metrica.connection.slice(0, 40) : null,
  };
}

/** Limitador em memoria por chave (IP), janela deslizante simples. */
export function criarLimitador(max: number, janelaMs: number) {
  const janelas = new Map<string, number[]>();
  return (chave: string, agora = Date.now()): boolean => {
    const recentes = (janelas.get(chave) ?? []).filter((t) => agora - t < janelaMs);
    if (recentes.length >= max) {
      janelas.set(chave, recentes);
      return false;
    }
    recentes.push(agora);
    janelas.set(chave, recentes);
    // Poda: sem isso o mapa cresce com todo IP que ja passou pelo projeto.
    if (janelas.size > 5000) {
      for (const [k, v] of janelas) if (v.every((t) => agora - t >= janelaMs)) janelas.delete(k);
    }
    return true;
  };
}
