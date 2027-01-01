import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { readFileSync } from "node:fs";
import { componentTagger } from "lovable-tagger";
import {
  serviceWorkerBuildPlugin,
  serviceWorkerPlugin,
} from "./scripts/lib/build-service-worker.mjs";
import {
  PREVIEW_HOSTS_EXATOS,
  PREVIEW_HOSTS_SUFIXOS,
  PREVIEW_HOSTS_PREFIXOS,
} from "./src/lib/previewHosts";

// https://vitejs.dev/config/
// Etapa 165: versao e build entram no bundle por `define`, nao por env var.
// `VITE_APP_VERSION` depende de alguem exportar a variavel antes do build -- e
// no build da Vercel ninguem exporta, entao todo relatorio de erro saia como
// "1.0.0". Lendo do package.json o valor e sempre o da build que gerou o erro.
const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf-8"));

// Etapa 105: o mesmo id vai para o bundle (`globalThis.__BUILD_ID__`) e para o
// `sw.js`. Se divergissem, o worker publicado nao mudaria entre deploys e o
// navegador nunca dispararia `updatefound` — sem prompt de "nova versao".
const BUILD_ID =
  process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? new Date().toISOString().slice(0, 19);

const HOSTS_PREVIEW = {
  buildId: BUILD_ID,
  hostsExatos: PREVIEW_HOSTS_EXATOS,
  hostsSufixos: PREVIEW_HOSTS_SUFIXOS,
  hostsPrefixos: PREVIEW_HOSTS_PREFIXOS,
};

export default defineConfig(({ mode }) => ({
  // Publicado em `globalThis` e nao em constante solta: constante injetada por
  // `define` nao existe quando o modulo e carregado nativamente (vitest 5 nao
  // aplica o define em import de ESM), e o erro vira "_ is not defined" no
  // teste. `globalThis` funciona nos dois caminhos.
  define: {
    "globalThis.__APP_VERSION__": JSON.stringify(pkg.version),
    // Identifica a build em si (nao so a versao): dois deploys da mesma
    // versao precisam ser distinguiveis ao investigar um erro.
    "globalThis.__BUILD_ID__": JSON.stringify(BUILD_ID),
    // E212: a previa da Vercel recebe o mesmo SUPABASE_PROJECT_REF da producao,
    // entao o ref entra no bundle para a trava comparar em tempo de uso.
    "import.meta.env.VITE_SUPABASE_REF_PRODUCAO__RAW": JSON.stringify(
      process.env.SUPABASE_PROJECT_REF ?? "",
    ),
  },
  server: {
    host: "::",
    port: 8080,
  },
  build: {
    target: 'es2022',
    // 'hidden' omitia o `//# sourceMappingURL=` mas o Vercel publica `dist/`
    // inteiro: os 164 .map ficavam acessiveis por URL direta, expondo os
    // fontes TypeScript completos. Guarda: scripts/ci/check-sourcemap-publico.mjs.
    sourcemap: false,
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        // Etapa 299: `manualChunks` e do rollup; esta build usa rolldown
        // (vite 8), que ignora a chave. O equivalente e `codeSplitting.groups`,
        // com os mesmos nomes de chunk que o `manualChunks` pretendia criar.
        // `test` usa caminho com separador: `id.includes('react')` apanhava
        // `react-hook-form`, `@radix-ui/react-*` e afins.
        codeSplitting: {
          groups: [
            { name: 'mapbox', test: /[\\/]node_modules[\\/]mapbox-gl[\\/]/ },
            // `recharts` depende de `react`; sem excluir o react, quem casasse
            // primeiro colocava o react dentro do chunk `charts` e o rolldown
            // resolvia o namespace do react como `import{y as t}from"./charts-*"`
            // em 65 chunks — o que arrastava o recharts para o grafo do entry.
            { name: 'charts', test: /[\\/]node_modules[\\/](recharts|d3-[a-z]+|victory-vendor)[\\/]/ },
            { name: 'motion', test: /[\\/]node_modules[\\/]framer-motion[\\/]/ },
            { name: 'supabase', test: /[\\/]node_modules[\\/]@supabase[\\/]/ },
            // Item 238 (UX-193): menu, cabecalho e barra inferior num pedaco proprio
            // para a navegacao ter teto de tamanho (chave `layout` do
            // performance-budget.json). Medido na #1618: 346,7 KB / 103,6 KB gzip.
            // So `src/components/layout` entra: o AppLayout importa quase todo o app,
            // entao o pedaco e o grafo do AppLayout, nao um subconjunto de telas.
            // `src/routes.ts` fica de fora de proposito: o App.tsx importa a mesma
            // lista, e duas entradas num grupo `test`-based duplicam o modulo em vez
            // de compartilhar.
            { name: 'layout', test: /[\\/]src[\\/]components[\\/]layout[\\/]/ },
            // `xlsx`/`jspdf` NAO tem grupo proprio de proposito: um grupo nomeado
            // que carrega `__vite__mapDeps` (todo chunk que faz import() interno,
            // como o xlsx com html2canvas) fazia o rolldown jogar o
            // `__vitePreload` dentro dele, e o entry passava a importa-lo
            // (`import{r as V}from"./export-*"`) — 126 KB gz no login.
            // Sem grupo, o rolldown fatia o xlsx pelo minSize padrao.
            {
              name: 'react-vendor',
              test: /[\\/]node_modules[\\/](react|react-dom|scheduler|@radix-ui|react-router|react-hook-form|@tanstack|lucide-react|clsx|tailwind-merge|class-variance-authority)[\\/]/,
              priority: 20,
            },
          ],
        },
      },
    },
  },
  plugins: [
    react(),
    mode === "development" && componentTagger(),
    // Etapa 105: serve o sw.js com build id/hosts ja substituidos (em dev os
    // placeholders crus chegariam ao navegador) e regrava o dist/sw.js no build,
    // porque o Vite copia public/ sem processar.
    serviceWorkerPlugin(HOSTS_PREVIEW),
    serviceWorkerBuildPlugin(HOSTS_PREVIEW),
  ].filter(Boolean),
  resolve: {
    alias: [
      // Item 218 (etapa 129): todo icone do lucide-react passa pelo wrapper, que
      // marca como decorativo (aria-hidden) quem nao tem rotulo proprio. Sem o
      // redirecionamento, o padrao so valeria para quem trocasse o import.
      // So o specifier exato: um alias de string seria substring e pegaria
      // tambem `lucide-react/dist/esm/lucide-react.js`, que o wrapper importa.
      { find: /^lucide-react$/, replacement: path.resolve(__dirname, "./src/lib/icones-lucide.tsx") },
      // Os demais viram regex tambem: o Vite compara o inicio da string, e um
      // `react` literal apanhava `react-hook-form` e `react/jsx-runtime`.
      { find: /^@\//, replacement: path.resolve(__dirname, "./src") + "/" },
      { find: /^react$/, replacement: path.resolve(__dirname, "./node_modules/react") },
      { find: /^react-dom$/, replacement: path.resolve(__dirname, "./node_modules/react-dom") },
      { find: /^react\/jsx-runtime$/, replacement: path.resolve(__dirname, "./node_modules/react/jsx-runtime.js") },
    ],
    dedupe: ["react", "react-dom", "react/jsx-runtime"],
  },
  optimizeDeps: {
    include: ["react", "react-dom", "react/jsx-runtime"],
  },
}));
