import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  build: {
    target: 'es2022',
    sourcemap: 'hidden',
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
  test: {
    environment: "jsdom",
    globals: true,
  },
  plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      react: path.resolve(__dirname, "./node_modules/react"),
      "react-dom": path.resolve(__dirname, "./node_modules/react-dom"),
      "react/jsx-runtime": path.resolve(__dirname, "./node_modules/react/jsx-runtime.js"),
    },
    dedupe: ["react", "react-dom", "react/jsx-runtime"],
  },
  optimizeDeps: {
    include: ["react", "react-dom", "react/jsx-runtime"],
  },
}));
