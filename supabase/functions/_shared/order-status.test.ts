import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import {
  bitrixStageFor,
  GEO_DELIVERY_STATUSES,
  GEO_PICKUP_STATUSES,
  STATUS_FINISHED,
  STATUS_LIVE,
} from './order-status.ts';

const mapa = new Map<string, string>([
  ['PENDING', 'NEW'],
  ['ON_GOING', 'EXECUTING'],
  ['COMPLETED', 'WON'],
]);

Deno.test('pickup cobre o status que o webhook grava para ASSIGNING_DRIVER', () => {
  for (const s of ['PENDING', 'ASSIGNING_DRIVER', 'MATCHED', 'ON_GOING']) {
    assertEquals(GEO_PICKUP_STATUSES.includes(s as never), true, s);
  }
});

Deno.test('pickup nao dispara em pedido ja coletado ou encerrado', () => {
  for (const s of ['PICKED_UP', 'DELIVERING', 'COMPLETED', 'CANCELLED']) {
    assertEquals(GEO_PICKUP_STATUSES.includes(s as never), false, s);
  }
});

Deno.test('entrega cobre DELIVERING e PICKED_UP', () => {
  assertEquals(GEO_DELIVERY_STATUSES.includes('DELIVERING' as never), true);
  assertEquals(GEO_DELIVERY_STATUSES.includes('PICKED_UP' as never), true);
});

Deno.test('status vivo e encerrado nao se sobrepoem', () => {
  const encerrados = new Set<string>(STATUS_FINISHED);
  const sobrepostos = STATUS_LIVE.filter((s) => encerrados.has(s));
  assertEquals(sobrepostos, []);
});

Deno.test('etapa do CRM vem do mapeamento quando existe', () => {
  assertEquals(bitrixStageFor('ON_GOING', mapa), 'EXECUTING');
});

Deno.test('status novo sem linha no mapeamento usa o padrao e nao volta para NEW', () => {
  assertEquals(bitrixStageFor('DELIVERING', mapa), 'EXECUTING');
  assertEquals(bitrixStageFor('ASSIGNING_DRIVER', mapa), 'PREPARATION');
});

Deno.test('status desconhecido devolve null para nao mexer na etapa', () => {
  assertEquals(bitrixStageFor('ALGO_NOVO', mapa), null);
  assertEquals(bitrixStageFor(null, mapa), null);
});
