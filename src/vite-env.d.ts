/// <reference types="vite/client" />

// Etapa 165: `__APP_VERSION__` e `__BUILD_ID__` vem de `define` no
// vite.config.ts / vitest.config.ts. Ficam em `globalThis` porque constante
// solta injetada por `define` nao existe quando o modulo e carregado
// nativamente (vitest 5 nao aplica o define em import de ESM).
declare global {
  // eslint-disable-next-line no-var
  var __APP_VERSION__: string | undefined;
  // eslint-disable-next-line no-var
  var __BUILD_ID__: string | undefined;
}

export {};
