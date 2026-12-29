import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { readFileSync } from "node:fs";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf-8"));

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    testTimeout: 30_000, // o padrao (5 s) reprovava por lentidao da maquina, no primeiro import pesado do arquivo
    coverage: {
      provider: 'v8',
      // `lcov` deixa o relatorio pronto para ser baixado como artefato.
      // `github-actions` NAO entra aqui: nesta versao do vitest ele e reporter
      // de *execucao* (`--reporter=github-actions`), nao de cobertura — listado
      // em `coverage.reporter` o vitest tenta importar o pacote npm
      // `github-actions` e a suite cai com ERR_MODULE_NOT_FOUND depois de
      // todos os testes passarem.
      reporter: ['text', 'json', 'html', 'lcov'],
      // Item 887: `all: true` e o que faz o numero ser o REAL do app. Sem ele
      // o vitest so conta os arquivos que algum teste importa, e um modulo sem
      // teste nenhum simplesmente some da conta — foi assim que o piso ficou
      // em 51% enquanto quase metade de `src/` nao tinha cobertura.
      all: true,
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.d.ts', 'src/**/*.test.{ts,tsx}', 'src/**/__tests__/**', 'src/test/**'],
      // Piso medido em 17/12/2026 com `all: true` sobre todo `src/`
      // (2.453 testes passando): 46,17 / 46,17 / 37,74 / 39,04. Ratchet: so
      // sobe. Os valores antigos (51 / 40 / 43 / 49) foram medidos apenas sobre
      // os arquivos ja importados por teste, por isso pareciam mais altos.
      thresholds: {
        lines: 46,
        functions: 37,
        branches: 39,
        statements: 44
      }
    },
    globals: true,
    env: {
      // client.ts instancia o supabase no import; sem env os testes de funcao
      // pura que importam hooks quebram no import. Valores dummy so p/ testes.
      VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL ?? "http://localhost:54321",
      VITE_SUPABASE_PUBLISHABLE_KEY: process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "test-anon-key",
    },
    // Etapa 165: `__APP_VERSION__`/`__BUILD_ID__` vem de `define` no
    // vite.config.ts; sem o mesmo define aqui, todo teste que importa
    // errorMonitoring.ts (via logger) quebra no import.
    define: {
      "globalThis.__APP_VERSION__": JSON.stringify(pkg.version),
      "globalThis.__BUILD_ID__": JSON.stringify("test"),
    },
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
  },
  resolve: {
    alias: [
      // O mesmo redirecionamento do build: o teste precisa ver o icone como o
      // app ve (aria-hidden aplicado pelo wrapper, item 218).
      { find: /^lucide-react$/, replacement: path.resolve(__dirname, "./src/lib/icones-lucide.tsx") },
      { find: /^@\//, replacement: path.resolve(__dirname, "./src") + "/" },
    ],
  },
});
