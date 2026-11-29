import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { extractRateLimits } from './index.ts';

Deno.test('etapa 095: usage_ratio e gravado em percentual (0-100)', () => {
  const snapshot = extractRateLimits(
    new Headers({ 'ratelimits-limit-service': '1000', 'ratelimits-remaining-service': '100' }),
  );
  // 90% consumidos: a coluna, o painel de Quota e a trigger esperam 90, nao 0.9.
  assertEquals(snapshot?.usageRatio, 90);
});

Deno.test('etapa 095: quota intacta grava 0 e quota esgotada grava 100', () => {
  const cheia = extractRateLimits(
    new Headers({ 'ratelimits-limit-service': '1000', 'ratelimits-remaining-service': '1000' }),
  );
  const vazia = extractRateLimits(
    new Headers({ 'ratelimits-limit-service': '1000', 'ratelimits-remaining-service': '0' }),
  );
  assertEquals(cheia?.usageRatio, 0);
  assertEquals(vazia?.usageRatio, 100);
});
