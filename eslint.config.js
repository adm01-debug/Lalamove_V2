import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "supabase/functions/**"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      "@typescript-eslint/no-unused-vars": "warn",
      // Etapa 164: nao restou nenhum `any` em src (os limites de API Lalamove/UAPI
      // foram tipados). Fica em `error` para nao voltar.
      "@typescript-eslint/no-explicit-any": "error",
      // Empty catch blocks are used deliberately to ignore localStorage/clipboard/share
      // failures that must never break the UI flow.
      "no-empty": ["error", { "allowEmptyCatch": true }],
      "no-console": ["warn", { "allow": ["warn", "error"] }]
    },
  },
  {
    // Etapa 164: a regra de `any` vale para o codigo do app (`src`, `e2e`), nao
    // para os scripts operacionais em `scripts/` -- eles falam com o PostgREST e
    // com o pg sem tipos gerados e usam `any` de proposito para inspecionar o
    // banco. Com a regra ligada aqui, o job do CI quebrava em 27 linhas.
    files: ["scripts/**/*.ts"],
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
);
