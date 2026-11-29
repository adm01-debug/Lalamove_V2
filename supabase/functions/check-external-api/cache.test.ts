import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { comCache, limparCache } from './cache.ts';

Deno.test('chama uma vez dentro do TTL', async () => {
  limparCache();
  let chamadas = 0;
  const buscar = () => Promise.resolve(++chamadas);
  assertEquals(await comCache('cidades', 60_000, buscar), 1);
  assertEquals(await comCache('cidades', 60_000, buscar), 1);
  assertEquals(chamadas, 1);
});

Deno.test('TTL vencido volta a chamar', async () => {
  limparCache();
  let chamadas = 0;
  const buscar = () => Promise.resolve(++chamadas);
  await comCache('vencido', 0, buscar);
  await comCache('vencido', 0, buscar);
  assertEquals(chamadas, 2);
});

Deno.test('chaves diferentes nao se misturam', async () => {
  limparCache();
  assertEquals(await comCache('a', 60_000, () => Promise.resolve('A')), 'A');
  assertEquals(await comCache('b', 60_000, () => Promise.resolve('B')), 'B');
});
