# P-05 — E2E autenticado (RBAC e MFA) nunca roda na CI

**Etapa:** 027 · **Achado:** A-012 · **Severidade:** Alta
**Estado:** parte segura entregue; duas acoes dependem do dono.

## O furo

O check `E2E (Playwright)` e um dos required checks da `main`, mas so exercita os fluxos
nao autenticados (login-lockout, password-reset). `e2e/helpers/auth.ts:19-22` devolve
`null` quando `LOVABLE_BROWSER_SUPABASE_STORAGE_KEY` e
`LOVABLE_BROWSER_SUPABASE_SESSION_JSON` nao existem, e os specs chamam `test.skip`
(rbac, mfa, autocomplete, livemap-route, new-order-autocomplete). O Playwright conta
skip como sucesso: **uma regressao de permissao chega a producao com a CI verde.**

## O que ja foi feito (seguro, sem segredo novo)

1. **Redacao antes do upload** — passo `Redigir segredos do relatorio do Playwright` no
   job `e2e`, condicionado a `hashFiles('playwright-report/**') != ''`. O upload so sobe
   com `steps.redigir.outcome == 'success'`. Sem isso, ao injetar a sessao o trace do
   retry (`trace: on-first-retry`, `retries: 2`) levaria o token para dentro do artifact.
2. **Guarda ligado** — `node scripts/ci/check-e2e-artifact-secrets.mjs` roda no job e
   falha se alguem publicar o report junto de credencial de E2E sem redigir.

## O que falta (depende do dono)

### (a) Criar os dois secrets — usuario de TESTE dedicado, nunca conta real

Em `adm01-debug/Lalamove_V2` → Settings → Secrets and variables → Actions:

- `LOVABLE_BROWSER_SUPABASE_STORAGE_KEY` — a chave usada no `localStorage` pelo
  `supabase-js` (formato `sb-<projeto>-auth-token`).
- `LOVABLE_BROWSER_SUPABASE_SESSION_JSON` — o JSON da sessao desse usuario de teste.

Esse usuario precisa de papel **operador comum** (nao admin) e **sem MFA**, senao o
proprio spec de MFA nao tem como provar o bloqueio.

### (b) Decidir onde o job autenticado roda

O guarda `check-pr-workflow-secrets.mjs` recusa, com razao, qualquer segredo
privilegiado em workflow com `pull_request`. **Nao contorne isso colocando o segredo no
`ci.yml`**: o arquivo aceita PR, e um PR malicioso poderia imprimir o token. O caminho
correto e um job **separado**, que nao roda em PR:

```yaml
on:
  push:
    branches: [main, develop]   # sem pull_request
```

O custo e honesto: PR deixa de ser bloqueada por regressao de RBAC; quem pega e a `main`.
A alternativa que mantem bloqueio em PR e o padrao do `pull_request_target` com
aprovacao de ambiente protegido — mais trabalho, e nao recomendado sem revisao de
seguranca.

## Como verificar depois de (a) e (b)

No ultimo run do job autenticado, `npx playwright test --reporter=line` deve mostrar
**0 skipped** e rbac/mfa como `passed`.