/// <reference types="vite/client" />

// Injetadas por `define` no vite.config.ts / vitest.config.ts (etapa 165).
// Ficam em `globalThis` porque constante solta injetada por `define` nao
// existe quando o modulo e carregado nativamente (vitest 5 nao aplica o
// define em import de ESM).
declare const __APP_VERSION__: string | undefined;
declare const __BUILD_ID__: string | undefined;
interface GlobalThis {
  __APP_VERSION__?: string;
  __BUILD_ID__?: string;
}
