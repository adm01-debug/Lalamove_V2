import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { readFileSync } from "node:fs";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf-8"));

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    coverage: {
      provider: 'v8',
      // `lcov` deixa o relatorio pronto para ser baixado como artefato.
      // `github-actions` NAO entra aqui: nesta versao do vitest ele e reporter
      // de *execucao* (`--reporter=github-actions`), nao de cobertura — listado
      // em `coverage.reporter` o vitest tenta importar o pacote npm
      // `github-actions` e a suite cai com ERR_MODULE_NOT_FOUND depois de
      // todos os testes passarem.
      reporter: ['text', 'json', 'html', 'lcov'],
      // Piso medido em 05/12/2026 com o suite atual (51,46 / 40,19 / 43,46 /
      // 49). Ratchet: so sobe. Deixar 70 aqui deixava o bloco decorativo — o
      // vitest ignora thresholds quando a cobertura nao e coletada.
      thresholds: {
        lines: 51,
        functions: 40,
        branches: 43,
        statements: 49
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
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});
