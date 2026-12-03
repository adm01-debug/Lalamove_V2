import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';

// Etapa 015: o insert em lalamove_orders gravava o serviceType cru (LALAGO, VAN...)
// na coluna vehicle_type, que é enum de 4 valores — 22P02 e o pedido pago na
// Lalamove sumia do painel. Aqui travamos o mapeamento lido do próprio index.ts
// (importá-lo executaria serve() e os clients).
const ENUM_VALUES = ['MOTORCYCLE', 'CAR', 'VAN', 'TRUCK'];

const src = await Deno.readTextFile(new URL('./index.ts', import.meta.url));
const ini = src.indexOf('export function vehicleTypeFor(');
const body = src.slice(ini, src.indexOf('\n}\n', ini));

// Reprodução fiel da função: agrupa os `case` até o `return` seguinte.
function vehicleTypeFor(serviceType: string): string {
  const map = new Map<string, string>();
  let acc: string[] = [];
  let fallback = 'MOTORCYCLE';
  for (const line of body.split('\n')) {
    const c = line.match(/case '([A-Z0-9_]+)':/);
    if (c) { acc.push(c[1]); continue; }
    const r = line.match(/return '([A-Z]+)';/);
    if (!r) continue;
    if (acc.length === 0) { fallback = r[1]; continue; }
    for (const k of acc) map.set(k, r[1]);
    acc = [];
  }
  return map.get(serviceType) ?? fallback;
}

Deno.test('todo serviceType cai num valor do enum vehicle_type (etapa 015)', () => {
  for (const st of [
    'LALAGO', 'LALAPRO', 'LALAGOFOUR', 'CAR', 'CARFOURH', 'HATCHBACK', 'HATCHFOURH',
    'UV_FIORINO', 'UV_4H', 'VAN', 'VANFOURH', 'TRUCK330', 'TRUCK3_5T', 'TRUCK_6H',
    'SERVICO_DESCONHECIDO',
  ]) {
    assertEquals(ENUM_VALUES.includes(vehicleTypeFor(st)), true, `${st} → ${vehicleTypeFor(st)}`);
  }
});

Deno.test('moto/carro/van/caminhão derivam do serviço real', () => {
  assertEquals(vehicleTypeFor('LALAGO'), 'MOTORCYCLE');
  assertEquals(vehicleTypeFor('LALAGOFOUR'), 'MOTORCYCLE');
  assertEquals(vehicleTypeFor('HATCHBACK'), 'CAR');
  assertEquals(vehicleTypeFor('UV_FIORINO'), 'CAR');
  assertEquals(vehicleTypeFor('VAN'), 'VAN');
  assertEquals(vehicleTypeFor('TRUCK330'), 'TRUCK');
});
