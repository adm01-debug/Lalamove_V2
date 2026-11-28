import { assertEquals } from 'jsr:@std/assert@1';

// Etapa 058 (B-004): a origem é decidida por requisição, não fixada em
// `allowedOrigins[0]`, e a resposta sempre varia por `Origin`.
const orig = Deno.env.get('ALLOWED_ORIGINS');
Deno.env.set('ALLOWED_ORIGINS', 'https://app.exemplo.com, https://app-preview.vercel.app');

const { corsFor, corsOrigin } = await import('./cors.ts');

function reqCom(origin?: string): Request {
  return new Request('https://x/functions/v1/lalamove-api', {
    headers: origin ? { origin } : {},
  });
}

Deno.test('cors: primeira origem permitida recebe eco', () => {
  assertEquals(corsOrigin(reqCom('https://app.exemplo.com')), 'https://app.exemplo.com');
});

Deno.test('cors: SEGUNDA origem permitida também recebe eco (antes quebrava)', () => {
  assertEquals(
    corsOrigin(reqCom('https://app-preview.vercel.app')),
    'https://app-preview.vercel.app',
  );
  assertEquals(
    corsFor(reqCom('https://app-preview.vercel.app'))['Access-Control-Allow-Origin'],
    'https://app-preview.vercel.app',
  );
});

Deno.test('cors: origem desconhecida não recebe header e não cai em *', () => {
  const headers = corsFor(reqCom('https://site-de-teste.invalid'));
  assertEquals(headers['Access-Control-Allow-Origin'], undefined);
  assertEquals(headers['Vary'], 'Origin');
});

Deno.test('cors: Vary: Origin entra mesmo quando a origem é recusada', () => {
  assertEquals(corsFor(reqCom('https://evil.invalid'))['Vary'], 'Origin');
});

Deno.test('cors: chamada servidor-a-servidor (sem Origin) não ecoa nada', () => {
  assertEquals(corsOrigin(reqCom()), null);
  assertEquals(corsFor(reqCom())['Access-Control-Allow-Origin'], undefined);
});

Deno.test('cors: sem ALLOWED_ORIGINS nada é emitido (fail-closed)', async () => {
  Deno.env.delete('ALLOWED_ORIGINS');
  const mod = await import('./cors.ts?semvar');
  assertEquals(mod.corsFor(reqCom('https://app.exemplo.com'))['Access-Control-Allow-Origin'], undefined);
});

if (orig === undefined) Deno.env.delete('ALLOWED_ORIGINS');
else Deno.env.set('ALLOWED_ORIGINS', orig);
