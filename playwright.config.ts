import { defineConfig, devices } from '@playwright/test';
import { quarentena } from './e2e/quarantine.js';
import { specsEmQuarentena } from './scripts/ci/check-quarantine.mjs';

/**
 * Configuração E2E (Playwright) para os fluxos sensíveis de segurança:
 * reset de senha, verificação MFA e controle de acesso baseado em papéis (RBAC).
 *
 * O servidor de desenvolvimento (Vite) roda na porta 8080. Em CI, o Playwright
 * sobe o servidor automaticamente; localmente reutiliza um já em execução.
 */
const PORT = Number(process.env.E2E_PORT ?? 8080);
const BASE_URL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;
const MOBILE_SPEC = /mobile-shell\.e2e\.ts/;
const TABLET_SPEC = /tablet-shell\.e2e\.ts/;

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  // Specs em quarentena (com prazo e issue) não rodam; ver e2e/quarantine.js.
  testIgnore: specsEmQuarentena(quarentena),
  // Gera `e2e/.auth/<papel>.json` (storageState por papel) antes da suíte.
  globalSetup: './e2e/global-setup.ts',
  // Timeout conservador: fluxos de auth dependem de rede/backend.
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // Um por vez no CI: em repositorio privado a maquina tem 2 nucleos, e o servidor do
  // app disputa CPU com o navegador. Com 2, os testes estouram o tempo de espera.
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    viewport: { width: 1280, height: 900 },
  },
  projects: [
    // Desktop: nenhuma sessão por padrão — quem precisa de um papel aplica
    // `test.use({ storageState: estadoSeExistir(papel) })` no próprio spec.
    { name: 'chromium', testIgnore: [MOBILE_SPEC, TABLET_SPEC], use: { ...devices['Desktop Chrome'] } },
    // Etapa 185: o tablet (820x1180) e a faixa onde o layout troca do mobile
    // para o desktop. Viewport proprio no CI, como os projetos mobile abaixo.
    {
      name: 'Tablet',
      testMatch: TABLET_SPEC,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 820, height: 1180 },
        hasTouch: true,
        browserName: 'chromium',
      },
    },
    // Etapa 185: o shell público precisa ser usável nos dois aparelhos de
    // referência. Os projetos mobile rodam só o spec de shell mobile.
    // Mesmo motor do chromium (emulando cada aparelho): o CI instala só o
    // chromium, e o WebKit só estaria disponível em instalacao e2e própria.
    { name: 'Pixel 7', testMatch: MOBILE_SPEC, use: { ...devices['Pixel 7'], browserName: 'chromium' } },
    { name: 'iPhone 14', testMatch: MOBILE_SPEC, use: { ...devices['iPhone 14'], browserName: 'chromium' } },
  ],
  webServer: {
    command: 'npm run dev -- --port ' + PORT,
    // Os specs carregam o app de verdade: sem as variáveis do Supabase a tela
    // quebra com "supabaseUrl is required" e o teste acusa falha falsa. O CI
    // injeta VITE_SUPABASE_URL/VITE_SUPABASE_PUBLISHABLE_KEY no job.
    env: {
      VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL ?? '',
      VITE_SUPABASE_PUBLISHABLE_KEY: process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '',
    },
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
