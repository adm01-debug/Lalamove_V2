import type { GeoFunction } from '@/hooks/useGeoAdmin';
import { formatCurrency } from '@/lib/format';

/** Rótulo de negócio para cada função geo (a chave é o CHECK do banco). */
export const FUNCTION_LABEL: Record<GeoFunction, { label: string; hint: string }> = {
  tiles: { label: 'Mapa (tiles)', hint: 'Carregamento do mapa no painel e no rastreio' },
  autocomplete: { label: 'Autocomplete de endereço', hint: 'Sugestões enquanto o operador digita' },
  geocode: { label: 'Geocodificação', hint: 'Endereço digitado para coordenada' },
  reverse: { label: 'Geocodificação reversa', hint: 'Coordenada do GPS para endereço' },
  route: { label: 'Rota', hint: 'Traçado e tempo de viagem ponta a ponta' },
  matrix: { label: 'Matriz de distância', hint: 'Vários veículos por destino de uma vez' },
  static: { label: 'Mini-mapa estático', hint: 'Imagem de mapa em PDF, e-mail e relatório' },
  snap: { label: 'Encaixe na via', hint: 'Corrige o pino do GPS para a rua mais próxima' },
  validate: { label: 'Validação de endereço', hint: 'Confere se o endereço existe antes de salvar' },
  isochrone: { label: 'Área de alcance', hint: 'Até onde dá para chegar em N minutos' },
  optimization: { label: 'Otimização de rota', hint: 'Melhor sequência de entregas' },
  tilequery: { label: 'Consulta por área', hint: 'Que features existem num ponto do mapa' },
};

export const PROVIDER_LABEL: Record<string, string> = {
  mapbox: 'Mapbox',
  google: 'Google Maps',
  auto: 'Automático',
  off: 'Desligado',
};

/**
 * Etapa 63: qual provedor realmente atende cada função. Célula desabilitada
 * quando o provedor não oferece — evita trocar e quebrar a função.
 * Espelha `GeoProvider.supports` do `geo-gateway` (google ainda não implementado).
 */
export const FUNCTION_SUPPORT: Record<GeoFunction, { mapbox: boolean; google: boolean; auto: boolean }> = {
  // MB-063: o gateway devolve 501 para tiles no Google e snap so existe no
  // Mapbox (Map Matching); o Google cobre snap pela Roads API. A celula
  // desabilitada aqui e a mesma lista de `supports` de cada provider.
  tiles: { mapbox: true, google: false, auto: true },
  autocomplete: { mapbox: true, google: true, auto: true },
  geocode: { mapbox: true, google: true, auto: true },
  reverse: { mapbox: true, google: true, auto: true },
  route: { mapbox: true, google: true, auto: true },
  matrix: { mapbox: true, google: true, auto: true },
  static: { mapbox: true, google: true, auto: true },
  snap: { mapbox: true, google: false, auto: true },
  validate: { mapbox: false, google: true, auto: true },
  isochrone: { mapbox: true, google: false, auto: false },
  optimization: { mapbox: true, google: false, auto: false },
  tilequery: { mapbox: true, google: false, auto: false },
};

export function unsupportedReason(fn: GeoFunction, value: 'mapbox' | 'google'): string | null {
  if (FUNCTION_SUPPORT[fn][value]) return null;
  const other = value === 'mapbox' ? 'Google Maps' : 'Mapbox';
  return `${other} não atende "${FUNCTION_LABEL[fn].label}"`;
}

/** Opcao que representa ausencia de provedor reserva. */
export const FALLBACK_NONE = 'none';

export function providerLabel(value: string | null): string {
  if (!value) return '—';
  return PROVIDER_LABEL[value] ?? value;
}

/** Consumo geo é cobrado em dólar pelo provedor. Delega a `@/lib/format`. */
export function fmtMoney(value: number): string {
  return formatCurrency(value, 'USD');
}

/**
 * Etapa 70 do plano Mapbox: o que muda de verdade ao trocar de provedor.
 * Fonte: `docs/MAPBOX.md` (paridade ETA, cobertura BR, decisões M1–M10).
 */
export const PARITY_ROWS: Array<{ tema: string; mapbox: string; google: string; impacto: 'igual' | 'mapbox' | 'google' }> = [
  {
    tema: 'Validação de endereço',
    mapbox: 'Não oferece',
    google: 'Valida e corrige o CEP antes de salvar',
    impacto: 'google',
  },
  {
    tema: 'Moto (entrega de duas rodas)',
    mapbox: 'Perfil `driving` — não tem perfil de moto',
    google: 'Também não tem perfil de moto',
    impacto: 'igual',
  },
  {
    tema: 'Encaixe do GPS na via (snap)',
    mapbox: 'Incluído na franquia gratuita de Map Matching',
    google: 'Cobra por Roads API desde a primeira chamada',
    impacto: 'mapbox',
  },
  {
    tema: 'Área de alcance (isócrona)',
    mapbox: 'Incluída, desenha o polígono em 1 chamada',
    google: 'Sem endpoint equivalente — só simulando várias rotas',
    impacto: 'mapbox',
  },
  {
    tema: 'Autocomplete',
    mapbox: 'Cobra por sessão (várias teclas = 1 sessão)',
    google: 'Cobra por requisição, inclusive cada tecla',
    impacto: 'mapbox',
  },
  {
    tema: 'Retenção de dados',
    mapbox: 'Chamada temporária não é gravada pelo provedor',
    google: 'Guarda o resultado conforme o termo de uso',
    impacto: 'mapbox',
  },
  {
    tema: 'ETA e traçado de rota',
    mapbox: 'Paridade medida contra a Lalamove em `docs/MAPBOX.md`',
    google: 'Também tem trânsito em tempo real',
    impacto: 'igual',
  },
];

export const PARITY_IMPACT_LABEL: Record<'igual' | 'mapbox' | 'google', string> = {
  igual: 'Igual nos dois',
  mapbox: 'Só no Mapbox',
  google: 'Só no Google',
};