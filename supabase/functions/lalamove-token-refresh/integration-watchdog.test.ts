import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import {
  evaluateWalletBalance,
  evaluateWebhookSilence,
} from './integration-watchdog.ts';

const AGORA = Date.parse('2026-12-17T18:00:00.000Z');

/** Item 560: webhook parado (sem evento ha 6 h) precisa virar alerta. */
Deno.test('webhook silencioso ha mais de 6 h', () => {
  const r = evaluateWebhookSilence('2026-12-17T11:00:00.000Z', AGORA, 360);
  assertEquals(r.silent, true);
  assertEquals(r.reason, 'silent');
  assertEquals(r.ageMinutes, 420);
});

Deno.test('webhook recente nao alarma', () => {
  const r = evaluateWebhookSilence('2026-12-17T17:50:00.000Z', AGORA, 360);
  assertEquals(r.silent, false);
  assertEquals(r.reason, 'fresh');
  assertEquals(r.ageMinutes, 10);
});

Deno.test('nunca recebeu webhook conta como silencioso', () => {
  const r = evaluateWebhookSilence(null, AGORA, 360);
  assertEquals(r.silent, true);
  assertEquals(r.reason, 'never');
  assertEquals(r.ageMinutes, null);
});

Deno.test('data invalida nao vira silencio falso-negativo', () => {
  const r = evaluateWebhookSilence('nao-e-data', AGORA, 360);
  assertEquals(r.silent, true);
  assertEquals(r.reason, 'never');
});

Deno.test('exatamente na janela ainda e fresco', () => {
  const r = evaluateWebhookSilence('2026-12-17T12:00:00.000Z', AGORA, 360);
  assertEquals(r.silent, false);
  assertEquals(r.ageMinutes, 360);
});

/** Item 560: saldo conferido pelo snapshot, sem depender de evento de carteira. */
Deno.test('saldo em fen abaixo do limite', () => {
  const r = evaluateWalletBalance({ ret: 0, data: { balance_fen: 4200 } }, 5000);
  assertEquals(r.balanceFen, 4200);
  assertEquals(r.low, true);
});

Deno.test('saldo em fen acima do limite', () => {
  const r = evaluateWalletBalance({ ret: 0, data: { balance_fen: 45217 } }, 5000);
  assertEquals(r.balanceFen, 45217);
  assertEquals(r.low, false);
});

Deno.test('saldo em unidades do webhook e convertido para fen', () => {
  const r = evaluateWalletBalance({ data: { balance: 30 } }, 5000);
  assertEquals(r.balanceFen, 3000);
  assertEquals(r.low, true);
});

Deno.test('payload sem saldo nao alarma', () => {
  assertEquals(evaluateWalletBalance({ ret: 0, data: {} }, 5000).low, false);
  assertEquals(evaluateWalletBalance(null, 5000).balanceFen, null);
  assertEquals(evaluateWalletBalance({ ret: 1, msg: 'erro' }, 5000).low, false);
});

Deno.test('limite e exclusivo: igual nao e baixo', () => {
  assertEquals(evaluateWalletBalance({ data: { balance_fen: 5000 } }, 5000).low, false);
  assertEquals(evaluateWalletBalance({ data: { balance_fen: 4999 } }, 5000).low, true);
});