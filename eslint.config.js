import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import jsxA11y from "eslint-plugin-jsx-a11y";
import security from "eslint-plugin-security";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist"] },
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
      "jsx-a11y": jsxA11y,
      security,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // Item 707 (SC-5): padroes inseguros conhecidos (eval com expressao, regex
      // nao literal, child_process, segredo em comparacao que vaza tempo) viram
      // erro no lint em vez de depender de revisao manual.
      ...security.configs.recommended.rules,
      "security/detect-object-injection": "off",
      // Item 596: as regras do React Compiler (set-state-in-effect, purity,
      // immutability, preserve-manual-memoization) sao advisory e disparam em
      // padroes legitimos de sincronizacao (matchMedia, listeners, hidratacao
      // de estado). Ficam como aviso visivel no lint, nunca suprimidas linha a
      // linha com eslint-disable; exhaustive-deps e react-refresh ja sao warn.
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/purity": "warn",
      "react-hooks/immutability": "warn",
      "react-hooks/preserve-manual-memoization": "warn",
      // Etapa 111: acessibilidade verificada no lint, nao so em revisao manual.
      ...jsxA11y.flatConfigs.recommended.rules,
      // Etapa 116: o foco inicial dos dialogos de 2FA e do nome no perfil e
      // programatico via `useFocusOnMount`; nenhum `autoFocus` sobrou em src.
      // Em `error` para nao voltar a roubar foco na carga da pagina.
      "jsx-a11y/no-autofocus": "error",
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      "@typescript-eslint/no-unused-vars": "warn",
      // Etapa 164: nao restou nenhum `any` em src (os limites de API Lalamove/UAPI
      // foram tipados). Fica em `error` para nao voltar.
      "@typescript-eslint/no-explicit-any": "error",
      // Empty catch blocks are used deliberately to ignore localStorage/clipboard/share
      // failures that must never break the UI flow.
      "no-empty": ["error", { "allowEmptyCatch": true }],
      // Etapa 81: no codigo do app nada imprime no console direto -- `src/utils/logger`
      // silencia em producao e manda o erro para `errorMonitoring`. Em `warn` a regra
      // deixava passar `console.warn`/`console.error` com payload pessoal.
      "no-console": "error"
    },
  },
  {
    // Item 227 (FE-172): nenhuma linha de `src` passa de 400 caracteres. As
    // linhas gigantes foram reformatadas em 19/12/2026 e o teto vira erro no
    // `npm run lint` (que a CI roda em `lint-and-typecheck`) para nao voltarem.
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "max-len": ["error", { code: 400, ignoreComments: true, ignoreUrls: true, ignoreRegExpLiterals: true }],
    },
  },
  {
    // Etapa 81: quem pode falar no console e o proprio logger, os testes e as
    // ferramentas de linha de comando (`scripts`, `e2e`) -- essas rodam no terminal,
    // nunca no navegador do usuario.
    files: [
      "src/utils/logger.ts",
      "src/test/**/*.{ts,tsx}",
      "**/*.test.{ts,tsx}",
      "**/__tests__/**/*.{ts,tsx}",
      "scripts/**/*.ts",
      "e2e/**/*.{ts,tsx}",
    ],
    rules: {
      "no-console": "off",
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
  {
    // Edge Functions rodam em Deno, e `console` e o canal de log do servidor, nao
    // o navegador do usuario. As regras em `warn` tem divida antiga congelada no
    // baseline do `lint-ratchet`, que barra ocorrencia nova na PR.
    files: ["supabase/functions/**/*.ts"],
    languageOptions: {
      globals: { Deno: "readonly" },
    },
    rules: {
      "no-console": "off",
      "no-useless-escape": "warn",
      "prefer-const": "warn",
      "@typescript-eslint/no-empty-object-type": "warn",
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unused-expressions": "warn",
    },
  },
);
