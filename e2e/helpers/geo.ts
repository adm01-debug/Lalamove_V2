import type { Page } from '@playwright/test';

const GEO_PATTERN = '**/functions/v1/geo-gateway*';

/**
 * Libera a origem local do E2E para chamar a edge `geo-gateway` real.
 *
 * A edge em produção só ecoa `Access-Control-Allow-Origin` para origens que
 * estão em `ALLOWED_ORIGINS` (`supabase/functions/_shared/cors.ts`) — o
 * domínio de produção/preview da Vercel, nunca `http://localhost:8080` onde o
 * Playwright roda o app. Sem isso o navegador bloqueia o preflight e o cliente
 * `callGeo` cai em `GEO_TRANSPORT_ERROR` ("Failed to send a request to the
 * Edge Function") mesmo com a edge no ar.
 *
 * O proxy do Playwright repassa a requisição real para a edge (mesmo método,
 * mesmo JWT, mesmo payload) e só acrescenta o cabeçalho de CORS da origem
 * local na resposta — o gateway, o contrato e o cliente `callGeo` continuam
 * sendo exercitados de verdade.
 */
export async function autorizarGeoLocalhost(page: Page): Promise<void> {
  await page.route(GEO_PATTERN, async (route) => {
    const request = route.request();
    const origin = request.headers()['origin'];
    if (request.method() === 'OPTIONS') {
      await route.fulfill({
        status: 204,
        headers: {
          ...(origin ? { 'access-control-allow-origin': origin, vary: 'Origin' } : {}),
          'access-control-allow-methods': 'POST, OPTIONS',
          'access-control-allow-headers': request.headers()['access-control-request-headers'] ?? '*',
          'access-control-max-age': '600',
        },
      });
      return;
    }
    const response = await route.fetch();
    const headers = { ...response.headers() };
    if (origin) headers['access-control-allow-origin'] = origin;
    delete headers['content-encoding'];
    delete headers['content-length'];
    await route.fulfill({ response, headers });
  });
}
