import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import "./i18n";
import { initWebVitals } from "./utils/webVitals";
import { initErrorMonitoring } from "./services/errorMonitoring";
import { ativarFontes } from "./lib/fontes";

// Initialize Web Vitals monitoring. Em producao o beacon vai para a edge
// `web-vitals` (tabela `public.web_vitals`), que alimenta o painel
// /performance com os numeros reais dos clientes - etapa 100.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
initWebVitals({
  debug: import.meta.env.DEV,
  reportToAnalytics: import.meta.env.PROD && Boolean(supabaseUrl),
  analyticsEndpoint: supabaseUrl ? `${supabaseUrl}/functions/v1/web-vitals` : undefined,
});

// Fontes: o stylesheet entra com media="print" e passa para "all" aqui —
// sem handler inline, que a CSP (script-src 'self') bloquearia.
ativarFontes();

// Initialize runtime error monitoring
const cleanupErrorMonitoring = initErrorMonitoring();

// Cleanup on HMR
if (import.meta.hot) {
  import.meta.hot.dispose(() => cleanupErrorMonitoring());
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
