import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { classifyLalamoveStatus } from './classify.ts';

Deno.test('2xx e ok', () => {
  assertEquals(classifyLalamoveStatus(200).status, 'ok');
  assertEquals(classifyLalamoveStatus(204).status, 'ok');
});

Deno.test('credencial recusada vira degraded com o codigo na mensagem', () => {
  assertEquals(classifyLalamoveStatus(401), { status: 'degraded', message: 'Credencial recusada (401)' });
  assertEquals(classifyLalamoveStatus(403).status, 'degraded');
});

Deno.test('429 e quota, nao queda', () => {
  assertEquals(classifyLalamoveStatus(429).status, 'degraded');
});

Deno.test('5xx e down', () => {
  assertEquals(classifyLalamoveStatus(500).status, 'down');
  assertEquals(classifyLalamoveStatus(503).status, 'down');
});

Deno.test('4xx inesperado nao derruba o painel', () => {
  assertEquals(classifyLalamoveStatus(404), { status: 'degraded', message: 'API returned 404' });
});
