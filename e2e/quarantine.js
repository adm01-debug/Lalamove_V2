/**
 * Quarentena formal da suíte E2E — lida por `scripts/ci/check-quarantine.mjs`
 * e por `playwright.config.ts` (via `testIgnore`).
 *
 * Cada item precisa de: spec (`e2e/*.e2e.ts` existente), motivo, issue e prazo.
 * Item vencido derruba o CI. NÃO use quarentena para teste que não roda por
 * falta de credencial — para isso use skip condicional com o motivo explícito.
 */
export const quarentena = [];
