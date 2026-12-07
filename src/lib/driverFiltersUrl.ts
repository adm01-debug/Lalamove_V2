import { defaultFilters, type DriverFilters } from '@/components/drivers/AdvancedFilters';

/**
 * Filtros avancados de motorista em forma compacta para a URL.
 * Formato: `risco:0-10;nota:0-5;min:0;max:20;veic:CAR,VAN;inc:1;wl:0;bl:1`
 * Campo igual ao padrao e omitido, para o link ficar legivel.
 */
export function filtrosParaUrl(f: DriverFilters): string {
  const partes: string[] = [];
  if (f.riskScoreRange.join('-') !== defaultFilters.riskScoreRange.join('-')) {
    partes.push(`risco:${f.riskScoreRange[0]}-${f.riskScoreRange[1]}`);
  }
  if (f.ratingRange.join('-') !== defaultFilters.ratingRange.join('-')) {
    partes.push(`nota:${f.ratingRange[0]}-${f.ratingRange[1]}`);
  }
  if (f.minDeliveries !== defaultFilters.minDeliveries) partes.push(`min:${f.minDeliveries}`);
  if (f.maxDeliveries !== null) partes.push(`max:${f.maxDeliveries}`);
  if (f.vehicleTypes.length > 0) partes.push(`veic:${f.vehicleTypes.join(',')}`);
  if (f.hasIncidents !== null) partes.push(`inc:${f.hasIncidents ? 1 : 0}`);
  if (f.isWhitelisted !== null) partes.push(`wl:${f.isWhitelisted ? 1 : 0}`);
  if (f.isBlacklisted !== null) partes.push(`bl:${f.isBlacklisted ? 1 : 0}`);
  return partes.join(';');
}

const num = (v: string | undefined, padrao: number): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : padrao;
};

const par = (v: string | undefined, padrao: [number, number]): [number, number] => {
  const [a, b] = (v ?? '').split('-');
  const inicio = num(a, padrao[0]);
  const fim = num(b, padrao[1]);
  return inicio <= fim ? [inicio, fim] : [padrao[0], padrao[1]];
};

const tri = (v: string | undefined): boolean | null =>
  v === '1' ? true : v === '0' ? false : null;

export function filtrosDaUrl(bruto: string | null | undefined): DriverFilters {
  if (!bruto) return defaultFilters;
  const campos = new Map<string, string>();
  for (const parte of bruto.split(';')) {
    const i = parte.indexOf(':');
    if (i > 0) campos.set(parte.slice(0, i), parte.slice(i + 1));
  }
  const max = campos.get('max');
  return {
    riskScoreRange: par(campos.get('risco'), defaultFilters.riskScoreRange),
    ratingRange: par(campos.get('nota'), defaultFilters.ratingRange),
    minDeliveries: num(campos.get('min'), defaultFilters.minDeliveries),
    maxDeliveries: max === undefined || max === '' ? null : num(max, 0),
    vehicleTypes: (campos.get('veic') ?? '').split(',').filter(Boolean),
    hasIncidents: tri(campos.get('inc')),
    isWhitelisted: tri(campos.get('wl')),
    isBlacklisted: tri(campos.get('bl')),
  };
}
