/// <reference types="vite/client" />

// Etapa 165: `__APP_VERSION__` e `__BUILD_ID__` vem de `define` no
// vite.config.ts / vitest.config.ts. Ficam em `globalThis` porque constante
// solta injetada por `define` nao existe quando o modulo e carregado
// nativamente (vitest 5 nao aplica o define em import de ESM).
declare global {
  var __APP_VERSION__: string | undefined;
  var __BUILD_ID__: string | undefined;

  interface ImportMetaEnv {
    // E212: ref do Supabase de producao, injetado por `define` no build.
    readonly VITE_SUPABASE_REF_PRODUCAO__RAW?: string;
    // E010: destino do "Solicitar acesso"; sem valor o botao nao aparece.
    readonly VITE_ACCESS_REQUEST_EMAIL?: string;
  }
}

export {};
