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
        // Etapa 299: xlsx e jspdf casavam com `id.includes('xlsx')`, que tambem
        // casa com `node_modules/.vite/deps/...xlsx` e com qualquer caminho que
        // contenha "xlsx" — inclusive o proprio chunk de nome `export`. O escopo
        // agora e o pacote exato. Nao usar `@e965/xlsx` (o nome mudou para
        // `xlsx` e `@e965/xlsx` tambem casaria com outras entradas).
        manualChunks(id) {
          if (id.includes('react') || id.includes('react-dom') || id.includes('jsx-runtime')) return 'react-vendor';
          if (id.includes('@supabase')) return 'supabase';
          if (id.includes('mapbox-gl')) return 'mapbox';
          if (id.includes('recharts')) return 'charts';
          if (id.includes('framer-motion')) return 'motion';
          if (id.includes('node_modules/xlsx/') || id.includes('node_modules/jspdf/')) return 'export';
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
