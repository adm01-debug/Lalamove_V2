# Auditoria J — Testes como evidência de funcionalidade (05/12/2026)

Repo `/home/user/Lalamove_V2`, HEAD `9de05fa`. Somente leitura: nada foi editado nem commitado e não houve acesso ao banco.
Comparação feita contra `docs/auditorias/PENDENCIAS_DOCS_X_REALIDADE_2026-12-05.md` (coluna "Já catalogado").

## Resumo

- Vitest local: `npx vitest run --coverage --reporter=dot` → **132 arquivos, 1448 testes, todos verdes, exit 0** (59,6 s).
- A cobertura que a CI cobra (51/40/43/49) **só conta os 192 arquivos que algum teste importa**. Medindo os 383 arquivos de `src/` (sem `types.ts` gerado), a cobertura real fica em **27,67% de linhas, 26,37% de statements, 20,22% de funções e 21,0% de branches**. Há **195 arquivos com 0%**, entre eles `App.tsx`, `NewOrderDialog`, `LiveMap`, `OrderDetailModal`, `AppLayout` e `useMFA`.
- Deno: são 89 arquivos `*.test.ts` com 885 `Deno.test`. Todos rodam na CI pelo glob (`ci.yml:251-254`), e `check-test-inventory.mjs` responde OK. **Não rodei localmente** porque não há `deno` instalado nesta máquina: NÃO VERIFICADO aqui.
- Playwright: são 20 testes em 7 specs. **9 se auto-pulam sempre na CI** porque não há sessão injetada. Dos 11 que sobram, 2 (`login-lockout`) simulam o backend inteiro.
- Não achei nenhum `it.skip`, `.todo`, `.only`, `xit` ou `Deno.test({ignore:true})` em vitest/Deno. O único `ignore` é condicional, em `contract.integration.test.ts:348`.
- 8 edges não têm nenhum teste. A maior é `evaluate-driver`, com 917 linhas (score de risco e regras).
- 23 arquivos de teste verificam o **texto do código-fonte** (`readFileSync`/`readTextFile`) em vez de executar o código. Vários deles sustentam etapas marcadas `[x]`.

## Cobertura por pasta (vitest v8, todos os arquivos de `src/`)

Comando: `npx vitest run --coverage --coverage.include='src/**/*.{ts,tsx}'` (excluindo testes, `src/test/**`, `types.ts` e `*.d.ts`; thresholds zerados só para medir).
Total: Lines 27,67% (3817/13794) · Statements 26,37% (4184/15863) · Functions 20,22% (935/4624) · Branches 21,0% (2930/13949).

Para comparar, o comando pedido, sem `include` (como roda na CI), dá Lines 53,24% · Statements 50,88% · Functions 42,27% · Branches 44,62%, sobre 192 arquivos.

| Pasta | Arquivos | Arquivos 0% | Linhas | L% | S% | F% | B% |
|---|---|---|---|---|---|---|---|
| `src/hooks` | 85 | 35 | 4557 | 24.2 | 23.2 | 22.2 | 24.6 |
| `src/pages` | 57 | 42 | 2702 | 17.0 | 15.7 | 10.8 | 11.5 |
| `src/components/map` | 20 | 5 | 1325 | 52.4 | 50.2 | 49.5 | 37.9 |
| `src/components/ui` | 63 | 34 | 1267 | 20.6 | 18.5 | 12.1 | 3.1 |
| `src/lib` | 45 | 4 | 856 | 78.9 | 78.9 | 66.7 | 76.9 |
| `src/components/orders` | 10 | 5 | 659 | 21.2 | 19.6 | 19.4 | 17.1 |
| `src/components/layout` | 6 | 4 | 294 | 18.7 | 17.9 | 17.6 | 14.5 |
| `src/components/dashboard` | 13 | 10 | 264 | 12.1 | 11.6 | 9.4 | 9.5 |
| `src/utils` | 5 | 0 | 233 | 46.8 | 45.1 | 35.8 | 32.0 |
| `src/components/auth` | 9 | 6 | 232 | 24.6 | 24.1 | 17.1 | 24.6 |
| `src/components/notifications` | 3 | 1 | 103 | 15.5 | 14.8 | 0.0 | 0.0 |
| `src/pages/map-tools` | 7 | 7 | 102 | 0 | 0 | 0 | 0 |
| `src/components/lalamove` | 6 | 2 | 94 | 34.0 | 36.1 | 28.3 | 26.6 |
| `src/pages/reports` | 5 | 5 | 89 | 0 | 0 | 0 | 0 |
| `src/components/reports` | 1 | 0 | 85 | 8.2 | 7.5 | 0 | 0 |
| `src/components/drivers` | 4 | 4 | 80 | 0 | 0 | 0 | 0 |
| `src/App.tsx` | 1 | 1 | 74 | 0 | 0 | 0 | 0 |
| `src/pages/alert-configurations` | 1 | 0 | 67 | 80.6 | 74.7 | 68.0 | 60.7 |
| `src/components/admin` | 3 | 1 | 64 | 76.6 | 76.1 | 50.0 | 43.4 |
| `src/integrations` (sem types.ts) | 3 | 1 | 64 | 32.8 | 29.1 | 13.3 | 17.5 |
| `src/components/pwa` | 1 | 1 | 53 | 0 | 0 | 0 | 0 |
| `src/services` | 1 | 0 | 52 | 5.8 | 5.3 | 0 | 4.5 |
| `src/components/alerts` | 2 | 2 | 50 | 0 | 0 | 0 | 0 |
| `src/components/approvals` | 2 | 0 | 39 | 53.8 | 54.3 | 52.9 | 35.6 |
| `src/components/health`, `webhooks` | 2 | 2 | 70 | 0 | 0 | 0 | 0 |
| `src/pages/settings`, `approvals`, `drivers`, `lalamove`, `permissions`, `incidents`, `ratelimit`, `heatmap`, `orders`, `ip-whitelist`, `evaluations` | 19 | 19 | 175 | 0 | 0 | 0 | 0 |
| `src/pages/bitrix24` | 1 | 0 | 20 | 5.0 | 3.4 | 0 | 0 |

Os maiores arquivos com 0% (linhas v8): `components/map/LiveMap.tsx` (210), `components/orders/NewOrderDialog.tsx` (208), `pages/MapsSettingsPage.tsx` (153), `components/orders/OrderDetailModal.tsx` (138), `pages/DashboardRedesigned.tsx` (116), `pages/LiveMapPage.tsx` (107), `pages/AlertsPage.tsx` (107), `hooks/useWebAuthn.ts` (105), `components/layout/AppLayout.tsx` (105), `components/orders/ImportCSVDialog.tsx` (99), `pages/OrdersPage.tsx` (90), `pages/DriversPage.tsx` (86), `hooks/useBitrix24.ts` (80), `hooks/useMFA.ts` (74), `App.tsx` (74).

Edges não entram no vitest. A única medida que existe para elas é "tem `.test.ts` ou não", na tabela abaixo.

| Edge | Testes | `index.ts` (linhas) | Algum teste importa `index.ts`? |
|---|---|---|---|
| evaluate-driver | **0** | 917 | — |
| bitrix24-sync | **0** | 448 | — |
| external-companies | **0** | 446 | — |
| rotate-tokens | **0** | 241 | — |
| mcp-query | **0** | 233 | — |
| escalate-alerts | **0** | 115 | — |
| llm-wh | **0** | 99 | — |
| get-mapbox-token | **0** (só grep em `src/hooks/systemHealth.test.ts`) | 87 | — |
| send-notification | 7 | 1585 | não |
| lalamove-api | 6 | 1394 | não (2 leem o fonte como texto) |
| job-worker | 6 | 1395 | sim (5) |
| lalamove-webhook | 3 | 1250 | sim (1) |
| lalamove-uapi | 4 | 1198 | não |
| lalamove-token-refresh | 3 | 439 | não |
| demais (geo-gateway, zapp-callback, check-*, new-device-alert, passkey-login, route-analyzer, simulate-driver-movement, telemetry-csp-report, test-notification, geo-admin, lalamove-gateway, external-db-bridge, bitrix24-process-queue) | 1–9 | 44–391 | só `check-driver-alerts` |

## Achados

### 1. [alta] O gate de cobertura mede só os arquivos que algum teste importa (o piso 51% esconde cobertura real de 27,7%)
- **Status:** implementado_com_falha · **Já catalogado:** —
- **Evidência:** `vitest.config.ts:10-20` define `thresholds` (51/40/43/49) sem `coverage.include`. Nesta versão do vitest (`package.json:127`, ^5) só entram no relatório os arquivos carregados por algum teste. Sem `include` o relatório tem 192 arquivos e Lines 53,24%; com `include: src/**` tem 383 arquivos e Lines 27,67% / Functions 20,22% / Branches 21,0% / Statements 26,37%.
  O `docs/qa/05-PROGRESSO.md:464` marca `[x] 167` com "piso real medido 51/40/43/49", e a mesma linha volta como `:511 [x] 203`. Já `docs/agentes/mapa-repo.md:53` ainda diz "cobertura mínima de 70% configurada", e `docs/planos/PLANO_UX_NAVEGACAO_200_ETAPAS.md:469,1654` também cita 70%.
- **Efeito:** apagar o único teste de um arquivo tira esse arquivo do denominador, e a cobertura **sobe**. 195 arquivos (38 mil linhas não vazias) ficam fora do gate.
- **Falta:** pôr `coverage.include: ['src/**/*.{ts,tsx}']` com `exclude` dos testes e do `types.ts`, baixar o piso para o valor medido (27/20/21/26, em ratchet) e corrigir o `[x]` 167/203 e o `mapa-repo.md:53`.

### 2. [alta] O fluxo central (criar/ver pedido, mapa ao vivo, layout e rotas) não tem nenhum teste
- **Status:** nao_implementado · **Já catalogado:** "Testes das páginas críticas" (FE-184)
- **Evidência:** cobertura 0% em `src/components/orders/NewOrderDialog.tsx`, `OrderDetailModal.tsx`, `ImportCSVDialog.tsx`, `src/components/map/LiveMap.tsx`, `src/pages/LiveMapPage.tsx`, `OrdersPage.tsx`, `DashboardRedesigned.tsx`, `AlertsPage.tsx`, `DriversPage.tsx`, `src/components/layout/AppLayout.tsx` e `src/App.tsx`. 42 de 57 arquivos de `src/pages` estão em 0%, e 33 páginas não são citadas por nenhum teste (grep do nome em todos os `*.test.*`). Nenhum spec E2E cria ou cancela pedido (`ls e2e/`).
- **Falta:** specs vitest com estados de loading/erro/vazio/dados para NewOrderDialog, OrdersPage, LiveMapPage, DashboardRedesigned e AlertsPage, e um E2E de criar pedido com sessão injetada (depende do achado 3).

### 3. [alta] 9 de 20 testes E2E se pulam sempre na CI; os specs que sustentam etapas `[x]` nunca rodam
- **Status:** implementado_com_falha · **Já catalogado:** "E2E obrigatório não exercita RBAC/MFA: injetar sessão autenticada no CI" (QA-027) e "E2E/Playwright do pedido com autocomplete Mapbox e rota no mapa" (MB-044/MB-085)
- **Evidência:** `e2e/helpers/auth.ts:19-20` lê `LOVABLE_BROWSER_SUPABASE_*`, e `ci.yml:66-71` só passa `VITE_SUPABASE_*`. Por isso fazem `test.skip(!session)`: `autocomplete.e2e.ts:50` (2 testes), `livemap-route.e2e.ts:44` (3), `new-order-autocomplete.e2e.ts:64` (1), `mfa.e2e.ts:29` (1) e `rbac.e2e.ts:63,77` (2).
  Etapas `[x]` que citam esses specs como prova: `PLANO_MAPBOX_100_ETAPAS.md:356` e `:437`, `PLANO_GOOGLE_MAPS_100_ETAPAS.md:943` e `05-PROGRESSO.md:148` (027, cuja PR #440 foi fechada sem merge).
  Dos 11 testes que rodam, os 2 de `login-lockout.e2e.ts` interceptam o backend com 4 `page.route`.
- **Falta:** um secret com a sessão de um usuário de teste por papel, injetado no job E2E, e `skip` trocado por falha quando `CI=true`. Depende do dono, porque mexe em segredo e workflow.

### 4. [alta] 8 edges sem nenhum teste; o "teste" de `evaluate-driver` só confere rótulos de `case`
- **Status:** nao_implementado · **Já catalogado:** — (FE-038 trata só dos casos de integração I/O)
- **Evidência:** `find supabase/functions/<edge> -name '*.test.ts'` volta vazio para evaluate-driver (917 l), bitrix24-sync (448), external-companies (446), rotate-tokens (241), mcp-query (233), escalate-alerts (115), llm-wh (99) e get-mapbox-token (87).
  O `[x] 079` (`05-PROGRESSO.md:357`, "avaliador passou a reconhecer os 5 campos") se apoia em `src/pages/__tests__/riskRuleFields.test.ts:12-35`, que lê `evaluate-driver/index.ts` como texto e só confere se existe `case '<campo>':`. O `evaluateCondition` (`index.ts:417-504`) e o cálculo do score (`:265-267`) nunca são executados.
  Exemplo do que passa sem teste: `index.ts:470` e `:476` usam `driver.external_rating ?? 0` e `external_success_rate ?? 0`. Uma regra "nota externa < 3" casa com motorista que nem tem nota externa.
- **Falta:** extrair `evaluateCondition` e o cálculo de score para um módulo puro com teste de mesa. Testes de autorização para `rotate-tokens` e `mcp-query`.

### 5. [média] 23 arquivos de teste conferem o texto do código-fonte em vez de executá-lo
- **Status:** implementado_com_falha · **Já catalogado:** —
- **Evidência:** `grep -l readTextFile` nos testes Deno acha `_shared/cors-edges.test.ts`, `_shared/error-boundary-lalamove.test.ts:7-8`, `lalamove-api/cancel-204.test.ts:7`, `lalamove-api/priority-fee.test.ts:11`, `send-notification/fallback.test.ts` e `simulate-driver-movement/gate-simulacao.test.ts:7-9`. `grep -l readFileSync` nos testes vitest acha 17 arquivos, entre eles `src/hooks/systemHealth.test.ts:5-7`, `src/hooks/__tests__/ratingAusente.test.ts:5`, `src/pages/geo-ip-aviso.test.ts`, `src/hooks/usePermissions.gate-error.test.ts`, `src/hooks/jobQueueButtons.test.ts`, `src/components/orders/OrderDetailModal.stops-error.test.ts` e `src/__tests__/appRoutesSuspense.test.ts`.
  `cancel-204.test.ts:12-14` ainda **reimplementa** `statusDaBorda` e testa a cópia. A ligação com o código real é só `fonte.includes(...)` (`:46-50`).
  Etapas `[x]` que dependem disso: 029/A-014, 073/A-035, 261/B-041, 262/B-042, 269 e M-067.
- **Falta:** trocar o grep por execução sempre que a lógica puder ser extraída. Manter o grep só como guarda de regressão, sem contar como prova de funcionalidade.

### 6. [média] As edges grandes são testadas só em módulos extraídos; o handler e o roteamento de ações nunca rodam em teste
- **Status:** parcial · **Já catalogado:** "lalamove-api: as 15 ações e a assinatura HMAC não têm teste" (QA-282); para o webhook, "Webhook Lalamove: mapeamento de status, replay e idempotência sem teste" (QA-186)
- **Evidência:** nenhum teste importa `send-notification/index.ts` (1585 l), `lalamove-api/index.ts` (1394), `lalamove-uapi/index.ts` (1198), `lalamove-token-refresh/index.ts` (439) nem `geo-gateway/index.ts` (346). Contagem: `grep -l "from './index.ts'"` por pasta, em que só job-worker (5), lalamove-webhook (1) e check-driver-alerts (1) importam. Mesmo assim, o `[x] 282` está em `05-PROGRESSO.md:627`.
- **Falta:** extrair a montagem de quotation/order (lalamove-api) e o despacho por canal (send-notification) para funções puras e testá-las.

### 7. [média] Regra de transição de status: testada e verde, sem nenhum chamador
- **Status:** codigo_morto · **Já catalogado:** "Guarda de transição de status do pedido no banco (regra só na edge)" (QA-127)
- **Evidência:** `grep -rn shouldApplyStatusTransition src supabase` sem os testes só acha a definição, em `src/lib/lalamoveGuards.ts:72`. Mesmo assim, `05-PROGRESSO.md:412` marca `[x] 127`.
- **Falta:** ligar a regra no caminho que grava o status ou apagá-la junto com o teste.

### 8. [média] Roteador de mensageria: "silêncio por papel" e fallback temporizado são testados mas não são usados
- **Status:** codigo_morto · **Já catalogado:** "Fallback temporizado WhatsApp→SMS sem consumidor" (QA-147/MSG-090)
- **Evidência:** `resolveChannels`, `shouldFallback`, `applyQuietHours` e `suppressionReason` (`_shared/messaging/router.ts:132,172,254,328`) não têm chamador fora dos testes. A `send-notification/index.ts:32-39` importa só `DEDUP_SEVERITY_FREE_EVENTS`, `DRIVER_RATE_LIMIT`, `deveFallbackImediatoSms`, `isRateLimited`, `needsImmediateFallback` e `RATE_LIMIT_EXEMPT_EVENTS`, e usa outro módulo de silêncio (`./quiet-hours.ts`).
  A etapa 98 `[x]` (`PLANO_MENSAGERIA...:542-544`) e o comentário do `ci.yml:202-204` contam "silêncio noturno por papel" como protegido por teste.
- **Falta:** ligar as funções em `send-notification` ou tirar a afirmação do plano e do comentário da CI.

### 9. [média] Hooks de autenticação e operação com 0% de cobertura
- **Status:** nao_implementado · **Já catalogado:** "Testes de autenticação e RBAC" (FE-182, só para `useMFA`)
- **Evidência:** 36 hooks com 0%. Os mais sensíveis: `useMFA.ts` (74 linhas), `useWebAuthn.ts` (105, front do login por passkey), `useRole.ts` (35), `usePasswordResetActions.ts` (22), `useJobQueue.ts` (54), `useAlertConfigurations.ts` (38), `useUAPI.ts` (15), `useContacts.ts` (45) e `useErrorLogs.ts` (55).
- **Falta:** testes de `useMFA`, `useWebAuthn` e `useRole` primeiro, porque alimentam o `ProtectedRoute`.

### 10. [média] Os testes de integração I/O das edges não bloqueiam merge e estão vermelhos na `main`
- **Status:** implementado_com_falha · **Já catalogado:** "CI da main vermelha enquanto o AGENTS.md afirma que está verde" (QA-086); cobertura de casos em "Testes de integração I/O para as 18 edges" (FE-038)
- **Evidência:** o job `edge-integration-tests` só roda com `if: github.ref == 'refs/heads/main'` (`ci.yml:294`), fica depois do merge e não está entre os 7 required checks do `AGENTS.md`. Na mesma linha, a coluna "Já catalogado" registra 2 falhas em `external-db-bridge/index.test.ts:218,229`.
- **Falta:** isolar os testes que batem na produção e rodar o resto antes do merge.

### 11. [baixa] Etapa `[x]` cita `geo-gateway/schemas.test.ts`, que não existe
- **Status:** parcial · **Já catalogado:** —
- **Evidência:** `PLANO_GOOGLE_MAPS_100_ETAPAS.md:262` diz `[x] Teste Deno geo-gateway/schemas.test.ts`, mas `ls supabase/functions/geo-gateway/` não tem esse arquivo. A cobertura real está em `_shared/contract.test.ts:604-630`, e o próprio plano registra o desvio em `:353`.
- **Falta:** corrigir o texto do `[x]` da linha 262.

### 12. [baixa] As fixtures reais do provedor citadas em `[x]` não existem
- **Status:** parcial · **Já catalogado:** "Testes do provedor com fixtures reais" (MB-034)
- **Evidência:** `PLANO_GOOGLE_MAPS_100_ETAPAS.md:334` cita `geo-gateway/__fixtures__/`, e `PLANO_MAPBOX_100_ETAPAS.md:308` diz "Fixtures reais (gravadas 1×)". Mas `ls supabase/functions/geo-gateway/__fixtures__` dá "No such file", e o único diretório de fixtures é `supabase/tests/fixtures` (SQL). `google.test.ts` e `mapbox.test.ts` montam as respostas à mão.
- **Falta:** gravar as fixtures ou corrigir as duas etapas.

### 13. [baixa] ~20 testes de edge rodam só sem type-check, em Deno 1.x
- **Status:** parcial · **Já catalogado:** —
- **Evidência:** o passo glob (`ci.yml:251`) usa `deno test --allow-all --no-check`. Os arquivos que só aparecem ali, como `check-external-api/*`, `test-notification/*`, `_shared/{http,phone,risk,orderStatus,alert-rule,auth,geo-precision,httpTimeout,vehicleType,guardian-freshness,bitrix24-domain}.test.ts`, `route-analyzer/gate.test.ts`, `new-device-alert/authorize.test.ts` e `lalamove-webhook/{orderStatusUpdate,signatureAggregate}.test.ts`, nunca passam por `deno check`. O job usa `deno-version: v1.x` (`ci.yml:170`). A versão do runtime das edges em produção ficou NÃO VERIFICADA, porque `supabase/config.toml` não fixa `deno_version`.
- **Falta:** tirar o `--no-check` do glob e alinhar a versão do Deno da CI com a do runtime.

### 14. [baixa] Bitrix24: testes na CI e edge sem teste (candidato a descomissionamento)
- **Status:** candidato_descomissionamento · **Já catalogado:** —
- **Evidência:** `ci.yml:179-193` roda `_shared/bitrix24-token.test.ts` e `bitrix24-process-queue/concurrency.test.ts`, e o glob também roda `_shared/bitrix24-domain.test.ts`. `bitrix24-sync` (448 l) tem 0 testes, `hooks/useBitrix24.ts` tem 0% e `pages/Bitrix24Page.tsx` + `pages/bitrix24/*` estão em 5%. Pela decisão do dono de 28/11/2026, o Bitrix24 sai do ecossistema.
- **Falta:** não escrever testes novos. Ao remover as edges, apagar junto os 3 testes e as linhas do `ci.yml`.

### 15. [média] Não há teste negativo de RLS
- **Status:** nao_implementado · **Já catalogado:** "Gate de cobertura na CI e testes negativos de RLS" (AT-12)
- **Evidência:** `supabase/tests/` só tem as suítes geo (`geo_functions.test.sql`, `geo_trigger.test.sql`, cenários 1-12 de `02_scenarios.sql`) e o lockout (cenário 13, `:505`). Um grep por `rls|set role|request.jwt` em `supabase/tests/*` não acha nada.
- **Falta:** suíte SQL com anon/viewer/operator tentando ler e escrever tabelas sensíveis, ligada à CI.

## Etapas `[x]` cuja prova é um teste inexistente, pulado, de mock ou fora da CI

| Etapa | Prova citada | Situação real |
|---|---|---|
| GOOGLE `:262` (etapa 22) | `geo-gateway/schemas.test.ts` | arquivo não existe (cobertura em `contract.test.ts`) |
| GOOGLE `:334`, MAPBOX `:308` | fixtures reais em `__fixtures__/` | diretório não existe; respostas montadas à mão |
| MAPBOX `:356`, GOOGLE `:943` | `e2e/new-order-autocomplete.e2e.ts`, `e2e/autocomplete.e2e.ts` | `test.skip(!session)` sempre na CI |
| MAPBOX `:437` | `e2e/livemap-route.e2e.ts` | `test.skip(!session)` sempre na CI |
| QA `05-PROGRESSO:148` (027) | E2E RBAC/MFA autenticado | PR #440 fechada; os testes continuam sendo pulados |
| QA `05-PROGRESSO:357` (079) | `riskRuleFields.test.ts` | grep de `case` no fonte; o avaliador nunca é executado |
| QA `05-PROGRESSO:412` (127) | `lalamoveCanonical.test.ts` | a função testada não tem chamador |
| QA `05-PROGRESSO:464/511` (167/203) | piso de cobertura 51/40/43/49 | mede só os arquivos importados; o real é 27,7/20,2/21/26,4 |
| QA `05-PROGRESSO:627` (282) | testes da lalamove-api | só módulos extraídos e grep; as 15 ações continuam sem teste |
| MENSAGERIA `:542-544` (98) | silêncio por papel e fallback | `applyQuietHours`/`shouldFallback` sem chamador |
| QA 029/073/261/262/269, M-067 | testes Deno/vitest | leem o fonte como texto; `cancel-204` testa uma cópia local |
| QA `05-PROGRESSO` (integração) | `contract.integration` + `external-db-bridge` | só rodam depois do merge, fora dos required checks e vermelhos |

## O que não foi verificado

- Testes Deno: não há `deno` na máquina. O "verde" deles vem só da afirmação dos docs e da CI.
- E2E Playwright: não rodei, porque exige subir o Vite e o navegador.
- Produção (edges e banco): sem acesso, por regra do `AGENTS.md`.
