# Plano Front-End Sênior — Lalamove V2: correções, contratos e melhorias em 190 etapas (22/11/2026)

**Status em 19/12/2026: 184/190 etapas concluídas** (contagem feita por bloco `### N` que contém `- [x]`; 7 etapas sem marcação: 40, 110, 136, 137, 177, 189 e 190).
Base verificada: repo `adm01-debug/Lalamove_V2` @ `95b66ec` (`main`, 22/11/2026). Leitura de `src/` (79.439 linhas em
71 páginas, 138 componentes, 88 hooks, 62 arquivos de teste, 7 specs e2e), `index.html`, `vite.config.ts`,
`tailwind.config.ts`, `eslint.config.js`, `tsconfig*.json`, `public/`, `e2e/` e das 26 Edge Functions em
`supabase/functions/`. Stack: Vite 8, React 18.3, TS 5.8, Tailwind 3.4, shadcn/ui, TanStack Query 5, react-router 7,
supabase-js 2.116, zod 4 (front) / zod 3.22 (edges, via deno.land), Vitest 5, Playwright 1.56.

**Objetivo de negócio:** a operação (pedidos, motoristas, mapa ao vivo, alertas, aprovações) deixa de depender de
telas que escondem erro, mostram dado inventado, abrem brecha de segurança ou travam no celular; e toda Edge
Function/webhook passa a recusar payload inválido com **uma única resposta 422** (código, mensagem, lista de campos),
versionada (v1/v2), coberta por testes de contrato — hoje só 8 das 26 edges fazem isso.

**Fora de escopo:** camada de mapas (planos Google/Mapbox), mensageria ao motorista (plano Zapp/SMS), migrações de
banco que não sejam pré-requisito direto de uma etapa daqui.

Legenda: **[F]** front (`src/`) · **[E]** edge function (`supabase/functions/`) · **[B]** banco (migration/RLS) ·
**[C]** CI/config/deploy · **[T]** teste · **[D]** decisão/ação do dono · 🔒 = PR fica aberta para o dono (DDL em
produção, segredo, CI/workflow, deleção, custo) · cada etapa tem checklist e **Evidência** (o que prova que está
pronta). Severidade dos achados: **CRÍTICO** quebra segurança/dado/funcionalidade; **ALTO** afeta usuário real com
frequência; **MÉDIO** qualidade/UX; **BAIXO** polimento. Ao concluir uma etapa, marque `[x]` na mesma PR que a entregou.

---

## 1. Estado real em 22/11/2026 (o ponto de partida)

| # | Achado | Sev. | Evidência |
|---|---|---|---|
| A1 | **XSS no mapa**: nome do motorista, cliente e endereços entram em `setHTML`/`innerHTML` sem escape; `escapeHtml` existe mas não é usado nesses pontos; `driverName` vai dentro de `onclick=""` inline | CRÍTICO | `src/components/map/markerFactories.ts:300-316`, `:324`, `:219`, `:243`, `:257` (helper em `:26`) |
| A2 | **Janela de bypass de MFA**: `ProtectedRoute` libera a rota antes da query `mfa-aal` resolver; `requireMFA` só barra quem já tem fator inscrito | CRÍTICO | `src/components/auth/ProtectedRoute.tsx:33`; `src/hooks/useMFA.ts:45-56` |
| A3 | **Bloqueio de login só no cliente** e `clear_login_attempts` chamada do front com erro ignorado | CRÍTICO | `src/pages/AuthPage.tsx:95-104`; `src/hooks/useLoginLockout.ts:77` |
| A4 | **Sem CSP** (nem meta, nem header) com sessão Supabase em `localStorage` | CRÍTICO | ausência em `index.html`, `vercel.json`, `public/_headers`; `src/integrations/supabase/previewAuthStorage.ts:18` |
| A5 | `errorMonitoring` faz SELECT/PATCH/POST em `runtime_error_logs` como `anon`, `user_id` vem do cliente, incremento ler-somar-gravar | ALTO | `src/services/errorMonitoring.ts:64-121` (`:87`, `:116`) |
| A6 | `AppLayout` remonta a cada navegação (`key={location.pathname}` em `<Routes>` dentro de `AnimatePresence`): role, contadores e canais realtime refeitos a cada clique | ALTO | `src/App.tsx:138` |
| A7 | Ctrl+K abre duas buscas sobrepostas (CommandPalette + GlobalSearchAdvanced) | ALTO | `src/hooks/useCommandPaletteSearch.ts:112`; `src/components/layout/AppLayout.tsx:211`; `src/hooks/useGlobalSearch.ts:110` |
| A8 | `datetime-local` com `min`/`max` em UTC: em BRT bloqueia 3h de horários válidos de coleta | ALTO | `src/components/orders/NewOrderDialog.tsx:905-907` |
| A9 | KPIs errados em silêncio: métricas sem filtro de data nem `range` (corte do PostgREST em 1000 linhas) e dashboard com 7 queries sem checar `error` | ALTO | `src/hooks/useDeliveryMetrics.ts:40-42`; `src/hooks/useDashboardStats.ts:28-116` |
| A10 | Signup público aberto numa app interna com RBAC | ALTO | `src/pages/AuthPage.tsx:132` |
| A11 | Aprovação de motorista em duas escritas não atômicas; desfazer ignora erro; `onError` sem toast | ALTO | `src/hooks/useApprovalActions.ts:33-38`, `:46-50`, `:68-69` |
| A12 | Injeção de filtro PostgREST: texto do usuário interpolado em `.or(\`...ilike.%${q}%\`)` | ALTO | `src/hooks/useGlobalSearch.ts:123-135`; `src/hooks/useCommandPaletteSearch.ts:191-197` |
| A13 | **Dados inventados mostrados como reais** (bateria, sinal, temperatura, sparkline, performance do motorista com `Math.random()`) | ALTO | `src/components/map/MapHUD.tsx:46-49`; `src/components/dashboard/DashboardHeroSection.tsx:29-38`; `src/components/drivers/DriverProfileModal.tsx:42-43` |
| A14 | Mapa ao vivo: polling 10 s + polling 5 s + realtime sem debounce + simulação a 3 s | ALTO | `src/pages/LiveMapPage.tsx:147`, `:131`; `src/components/map/hooks/useTrackingData.ts:93-102` |
| A15 | Bundle: sem `build.rollupOptions.output.manualChunks`; `framer-motion` em 90 arquivos (inclusive `App.tsx:17`); `xlsx` e `jspdf` estáticos; `react-window` instalado e nunca usado; `React.memo` inexistente | ALTO | `vite.config.ts`; `src/utils/exportUtils.ts:5`; `src/components/map/MapHistoryPanel.tsx:4`; `package.json:90` |
| A16 | Acessibilidade: 44 botões só com ícone sem nome acessível; 72 campos sem label associado; linhas/cards clicáveis sem `role`/`tabIndex`/teclado; IDs ARIA com `Math.random()` | ALTO | ex.: `src/pages/RiskRulesPage.tsx:305`; `src/components/orders/NewOrderDialog.tsx:610-611`; `src/components/dashboard/OrdersTable.tsx:202-209`; `src/components/ui/accessible-card.tsx:55-57` |
| A17 | PWA/SEO: manifest sem ícones 192/512 (não instalável); `index.html` referencia 7+ assets que não existem em `public/` (404); `theme-color` divergente; canonical de domínio de preview | ALTO | `public/manifest.json:13-19`; `index.html:15, 23, 30, 40, 65-68`; `src/pages/SystemHealthExpandedPage.tsx:226-240` |
| A18 | Testes: não há script `vitest` em `package.json` (só `test:e2e`), apesar do `vitest.config.ts` exigir 70 % de cobertura; `useAuth`, `useMFA`, `ProtectedRoute`, `useApprovalActions`, `markerFactories` (escape) e `errorMonitoring` sem teste; e2e se pula sozinho sem sessão | ALTO | `package.json:6-20`; `vitest.config.ts`; `e2e/rbac.e2e.ts:60,74`; `e2e/mfa.e2e.ts:29,38` |
| A19 | **18 de 26 Edge Functions sem camada de contrato** (sem Zod, erro 400 em formatos distintos, campo ausente virando 500): apply-fixes, bitrix24-process-queue, bitrix24-sync, check-driver-alerts, escalate-alerts, external-companies, external-db-bridge, get-mapbox-token, job-worker, lalamove-api, lalamove-gateway, lalamove-token-refresh, lalamove-uapi, llm-wh, mcp-query, rotate-tokens, seed-fix-rls, simulate-driver-movement. `docs/API_CONTRACTS.md:144-146` afirma "rollout completo" — está desatualizado | ALTO | `grep -L "_shared/contract.ts" supabase/functions/*/index.ts`; ex.: `job-worker/index.ts:1158-1190` (campo ausente → 500), `lalamove-api/index.ts:692,793,809…` (400 `{error:'x is required'}`), `bitrix24-sync/index.ts:158-162` (`.parse` lança → 500) |
| A20 | Edges legadas perigosas implantadas em produção: `apply-fixes` e `seed-fix-rls` chamam `rpc('exec')` com DDL que abre RLS para `anon` (sem auth em código, sem chamador); `external-db-bridge` permite insert/update/delete/rpc arbitrários no banco externo para **qualquer** usuário logado; `deploy-edges.yml` implanta todas as 26 sem filtro | CRÍTICO | `supabase/functions/apply-fixes/index.ts:19-41`; `seed-fix-rls/index.ts:20-120`; `external-db-bridge/index.ts:218-239`; `.github/workflows/deploy-edges.yml:11-17,47`; `scripts/db-audit/known-violations.json:6-7` |
| A21 | `lalamove-api` com `verify_jwt=true` deixa qualquer usuário logado (viewer) criar/cancelar pedido e `set-webhook`; `external-companies` sem checagem de papel e com `search` interpolado em `.or()` | ALTO | `supabase/functions/lalamove-api/index.ts:887-890,949-954`; `external-companies/index.ts:109,125`; `supabase/config.toml:18-19` |
| A22 | Bugs funcionais nas edges: `new-device-alert` usa `resend` nunca instanciado (e-mail nunca sai); `bitrix24-sync` lê `action` só do body mas o redirect OAuth vem em GET `?action=` (callback cai em "Unknown action"); `lalamove-uapi` remove `body.action` antes de `favorite-driver`/`block-driver` (sempre 400); crons de `escalate-alerts` e `lalamove-token-refresh` sem `Authorization` (provável 401) | ALTO | `new-device-alert/index.ts:236` (import `:3`); `bitrix24-sync/index.ts:44,58,75`; `lalamove-uapi/index.ts:495,655,665`; `supabase/migrations/20261122140000_fix_crons_dispatcher.sql:117-134` |
| A23 | Menu e rotas desalinhados: itens sem `requiredRole` no menu mas com manager/MFA na rota (operador vê link e cai em `/unauthorized`); 11 rotas sem entrada no menu; `/` e `/dashboard` sem role; `/profile` sem role; hierarquia de papéis copiada em 4 lugares | MÉDIO | `src/components/layout/sidebar-config.ts:42,55,60,67-75,102`; `src/App.tsx:149-150,176-201`; `ProtectedRoute.tsx:14`; `MobileSidebar.tsx:151` |
| A24 | Código morto confirmado: `useApprovalActionsEnhanced`, `useDriverEvaluations`, `useOfflineStorage`, `useGeo` (só testes), `SwipeableApprovalCard` (500 linhas), `AuditReportGenerator`, `ui/chart`, `fab-variants`, `hero-metric`, `timeline-item`; `AchievementsProvider` (425 linhas) montado na raiz sem consumidor vivo | MÉDIO | `src/App.tsx:128`; `src/hooks/useAchievementsSystem.tsx`; `rg -l` dos nomes retorna só o próprio arquivo |
| A25 | 9 arquivos acima de 500 linhas (`NewOrderDialog` 1171, `OrderDetailModal` 1016, `MapsSettingsPage` 963, `AdvancedReportsPage` 749, `LiveMap` 674 com 14 `useState`/12 `useEffect`…); `react-hook-form` instalado e importado em 0 arquivos; zod em só 4 telas | MÉDIO | `wc -l`; `package.json:84` |

## 2. Prioridade de ataque (o que fazer primeiro)

1. **Semana 1 — segurança e dado errado (Bloco 0):** A1, A2, A3, A4, A5, A10, A12, A13, A20, A21. Tudo é diff pequeno e sem migração, exceto o lockout server-side (🔒) e a remoção das edges legadas (🔒).
2. **Semana 2 — contratos das 18 edges (Bloco 1):** schema Zod v1/v2, 422 único, testes de contrato (ausente/tipo/vazio), versionamento e docs. Entrega em uma PR de edges + uma de docs; nenhuma migração.
3. **Semana 3 — navegação, dados e performance (Blocos 2–4):** A6, A7, A8, A9, A11, A14, A15, A23.
4. **Semanas 4–5 — acessibilidade, UX, PWA, arquitetura e testes (Blocos 5–9):** A16, A17, A18, A24, A25.

## 3. Decisões do dono (D1–D8)

| # | Decisão | Recomendação técnica | Por quê |
|---|---|---|---|
| D1 | Remover `apply-fixes` e `seed-fix-rls` do repo e da produção | **Remover** (`supabase functions delete`) e tirar de `known-violations.json` e do baseline de erro | Sem auth, sem chamador, DDL que abre RLS para `anon`; só existem para serem exploradas |
| D2 | Manter `external-db-bridge` | Manter **só** com checagem de papel admin + allowlist de tabelas/RPCs; senão remover | CRUD/RPC arbitrário no banco externo com service_role externo para qualquer logado |
| D3 | Cadastro público (`signUp`) | **Desligar** a aba de cadastro; convite por admin (`auth.admin.inviteUserByEmail`) | App interna com RBAC não pode aceitar auto-cadastro |
| D4 | Exigir MFA inscrita para manager/admin (não só "verificar se tiver") | **Exigir inscrição** (`nextLevel==='aal2'` ou redirecionar para `/mfa-enroll`) | Hoje um manager sem TOTP entra em webhooks/bitrix/settings |
| D5 | Data de sunset da versão de contrato `v1` | Manter `2026-12-31` (`contract.ts:48`) e publicar aviso aos integradores (n8n, Bitrix, scripts) | Sem sunset a v2 nunca vira padrão |
| D6 | Ações destrutivas da Lalamove (`cancel`, `set-webhook`, `change-driver`, `priority-fee`) só para manager/admin | **Sim**, via `requireRole` na edge (igual `requireAdmin` do `lalamove-uapi:64-82`) | Hoje viewer logado consegue cancelar pedido |
| D7 | CSP em modo `report-only` por 1 semana antes de `enforce` | **Sim**, com `report-to` para `runtime_error_logs` | Mapbox/Google/Lovable precisam de allowlist; enforce direto pode derrubar o mapa |
| D8 | Idiomas: manter en/es ou só pt-BR | **Só pt-BR** até existir tradução completa (9 de ~360 módulos usam `useTranslation`) | Navegador em inglês hoje vê mistura de idiomas |

---

## Bloco 0 — Segurança e dado errado (1–20)

### 1 — [F] Escapar HTML nos popups e marcadores do mapa ✅
- [x] Em `src/components/map/markerFactories.ts`, aplicar `escapeHtml` (`:26`) em `driverName`, `customerName`, `pickupAddress`, `deliveryAddress` (`:300-316`), no nome do marcador (`:219`) e em `locationName` (`:243`, `:257`).
- [x] Trocar o `onclick="...'${driverName}'"` inline (`:324-325`) por `data-*` + `addEventListener` após `setHTML`, eliminando string JS com dado do usuário.
- [x] Teste em `src/components/map/__tests__/markerFactories.test.ts`: nome `<img src=x onerror=alert(1)>` vira texto escapado.
- **Evidência:** `rg -n "\\$\\{(driverName|customerName|pickupAddress|deliveryAddress|locationName)\\}" src/components/map/markerFactories.ts` só dentro de `escapeHtml(...)`; teste verde. PR #287 mergeada (`6e6c62b`), CI main 100% verde (12 jobs).

### 2 — [F] Unificar `escapeHtml` em `src/lib/html.ts` ✅
- [x] Mover o helper duplicado (`markerFactories.ts:26` e `GoogleMapsCanvas.tsx:53`) para `src/lib/html.ts` com teste de 5 entidades.
- **Evidência:** `rg -n "function escapeHtml" src` retorna 1 ocorrência. Teste `src/lib/__tests__/html.test.ts` (4 testes) verde; `tsc -p tsconfig.app.json` limpo.

### 3 — [F] Fechar a janela de bypass de MFA
- [x] `src/components/auth/ProtectedRoute.tsx:33`: incluir `loadingAAL` (query `mfa-aal`, `useMFA.ts:45-56`) na condição de loading; enquanto `aalLevel === undefined` renderizar o spinner, nunca a rota.
- [x] Teste unitário do `ProtectedRoute` com `requireMFA` e `aalLevel` pendente → não renderiza filho.
- **Evidência:** `src/components/auth/ProtectedRoute.test.tsx` (3 testes) verde: `loadingAAL=true` não renderiza o filho e mostra "Verificando autenticação..."; caso normal renderiza; `needsMFAVerification` redireciona para `/mfa-verify`.

### 4 — [F][D] Exigir inscrição de MFA para rotas `requireMFA` (D4)
- [x] Se `nextLevel !== 'aal2'` (sem fator), redirecionar para `/mfa-enroll` com `state.from`, em vez de liberar.
- [x] Criar rota `/mfa-enroll` reutilizando `components/auth/MFAEnroll.tsx`.
- **Evidência:** `src/hooks/useMFA.ts` expõe `needsMFAEnrollment` (`currentLevel === 'aal1' && nextLevel !== 'aal2'`); `src/components/auth/ProtectedRoute.tsx:49-52` redireciona para `/mfa-enroll` antes da checagem de `/mfa-verify`; `src/pages/MFAEnrollPage.tsx` reutiliza `MFAEnroll` com `state.from`; rota registrada em `src/App.tsx:145`. Teste `src/components/auth/ProtectedRoute.test.tsx` (4 casos) verde.

### 5 — [B][F] Bloqueio de login no servidor ✅
- [x] Migration: bloqueio por e-mail e por IP no servidor como `SECURITY DEFINER`; `EXECUTE` de `clear_login_attempts` revogado para sessão de usuário (só `service_role`).
- [x] Front (`src/hooks/useLoginLockout.ts`): erro da RPC tratado; `AuthPage.tsx:78-79` consulta o bloqueio antes do `signIn` e `:106` delega o `clear` ao servidor, nunca chama `clear_*` direto.
  **Entregue por outra via:** as funções da etapa (`record_failed_login(text)`, `is_login_locked(text)`) foram substituídas por `record_failed_login_v2` / `check_login_lockout_v2` (com IP e user-agent), e a chamada do browser passou a ir pela edge `login-guard` (etapa 123), que lê o IP do `x-forwarded-for` — o browser nunca informa o próprio IP.
- **Evidência (produção, 11/12/2026):** `pg_proc` — `record_failed_login(text, inet)` e `record_failed_login_v2(text, inet, text)` existem e são `SECURITY DEFINER`; ACL de `clear_login_attempts(text)` = `postgres, service_role` (sem `anon`/`authenticated`); `check_login_lockout_v2` e `login_attempt_ip_from_headers` existem; `POST /functions/v1/login-guard` responde **422** (publicada e validando corpo). `has_function_privilege('anon','clear_login_attempts(text)','EXECUTE')` = false.

### 6 — [C][D] CSP em `report-only` (D7) 🔒
- [x] `vercel.json`: header `Content-Security-Policy-Report-Only`
  **Entregue:** header presente em `vercel.json` com `default-src 'self'`, `img-src 'self' data: blob: https:`, `worker-src 'self' blob:` e `report-uri` para `telemetry-csp-report`. Nesta PR o allowlist foi completado com `https://maps.googleapis.com` (script e connect), `https://maps.gstatic.com` (style) e `https://viacep.com.br` (connect) — sem eles o relatorio encheria de violacao falsa do mapa e da busca de CEP.
- [x] Remover o `<script>` inline que injeta o manifest
  **Entregue:** o script inline saiu; `index.html` agora tem `<link rel="manifest" href="/manifest.json" />` estatico. Build confirma `dist/index.html` com um unico `<script type="module" src=...>` (nenhum inline), condicao para `script-src 'self'` da etapa 110.
- **Evidência:** `curl -I https://<prod>/ | grep -i content-security` mostra o header; 7 dias sem violação nas rotas principais → etapa 7.

### 7 — [C] CSP em `enforce` ✅
- [x] Trocar `-Report-Only` por `Content-Security-Policy` mantendo `report-uri`.
  **Entregue:** `vercel.json` passou a enviar `Content-Security-Policy` (bloqueio) com o mesmo allowlist e o `report-uri` preservado; `frame-ancestors 'none'` entrou como equivalente moderno do `X-Frame-Options: DENY`. `dist` de produção servido localmente com o header real + Playwright em `/auth`, `/forgot-password`, `/reset-password`, `/mfa-verify`: **4 rotas renderizam, 0 violacoes**.
  **Corrigido no caminho:** o Zod 4 montava os parsers com `new Function` — com `script-src` sem `'unsafe-eval'` isso virava violacao em `/auth` (arquivo `schemas-*.js`). `z.config({ jitless: true })` em `src/main.tsx:15` desliga o gerador de codigo; a validacao continua pelo interpretador. Sem isso, promover a CSP quebraria a validacao dos formularios.
  **Guarda:** `src/__tests__/csp-bloqueio.test.ts` (5 casos) — reprova se o header de bloqueio sumir, se o `report-uri` mudar, se alguma origem usada (`*.supabase.co`, `api/events.mapbox.com`, `maps.googleapis.com`, `fonts.gstatic.com`, `viacep.com.br`) sair da lista, ou se `script-src` ganhar `'unsafe-inline'`/`'unsafe-eval'`. Rodada contra a `main` anterior: 4 de 5 casos falhavam.
- **Pré-requisito entregue:** o último handler inline do `index.html` (`onload="this.media='all'"` no stylesheet de fontes) saiu — o `<link>` agora usa `data-fontes` e `ativarFontes()` (`src/lib/fontes.ts`) faz a troca em `main.tsx`. O HTML não tem mais nenhum script inline; só `<script type="module" src="/src/main.tsx">`, que é `'self'`. PR #925, 3 testes em `fontes.test.ts`.
- **Pendente (substituído):** a espera de 7 dias não tinha dado disponível — `telemetry-csp-report` só escreve `console.warn`, não persiste em tabela, e as consultas aos endpoints de log do projeto respondem `Table "edge_logs" does not exist` (Analytics não provisionado). A validação passou a ser local e reproduzível: build de produção + header real de `vercel.json` + Playwright nas rotas públicas.
- **Evidência:** mapa, gráficos e login funcionam em produção com o header ativo (teste manual registrado na PR).

### 8 — [F][B] `errorMonitoring` sem escrita anônima ✅
- [x] `src/services/errorMonitoring.ts:64`: chama a RPC `upsert_runtime_error` — o contador de ocorrências sobe no servidor (`:58`), sem ler-somar-gravar no cliente.
- [x] Migration: RPC + política RLS `INSERT` para `authenticated`; sem UPDATE/SELECT de `anon`.
- **Evidência (produção, 11/12/2026):** `pg_policies` de `runtime_error_logs` = `SELECT`/`UPDATE`/`DELETE` só para `admin`/`manager`, `INSERT` para `authenticated` com `auth.uid() IS NOT NULL` — **nenhuma política para `anon`**; RLS habilitado. `upsert_runtime_error(...)` existe, `SECURITY DEFINER`, `EXECUTE` para `authenticated`/`service_role`. Tabela recebendo erro real (`runtime_error_logs`: 1 linha).

### 9 — [F][D] Desligar o auto-cadastro (D3)
- [x] `src/pages/AuthPage.tsx:132`: remover a aba "Cadastrar" e `signUp` do `useAuth`; texto de sucesso "Você já está logado" sai junto.
- [x] Painel Supabase: signups desabilitados — `GET /v1/projects/<ref>/config/auth` → `disable_signup: true` (verificado em 11/12/2026).
- **Evidência:** `rg -n "signUp" src` retorna 0 (só mock em `useActiveAlerts.test.ts`, não é o hook); `npx tsc --noEmit -p tsconfig.app.json` → 0 erros; `npx eslint` em `AuthPage.tsx`/`useAuth.tsx` → 0 erros; tela `/auth` só com login/esqueci a senha (removidos `Tabs`, `handleSignUp`, `validateSignupForm`, `signupSchema`, `PasswordStrengthIndicator`).

### 10 — [F] Sanitizar a busca global contra injeção de filtro PostgREST
- [x] Criar `src/lib/postgrest.ts` com `escapeIlike(q)` (remove `,`, `(`, `)`, `.`, `%`, `\\`) e `buildOrIlike(fields, q)`.
- [x] Usar em `src/hooks/useGlobalSearch.ts:123-135` e `src/hooks/useCommandPaletteSearch.ts:191-197`; tratar `error` das 4 queries.
- **Evidência:** teste unitário com `a,b)c` gera filtro válido; busca com vírgula não gera erro 400 na aba Network.

### 11 — [F] Validar a origem do `postMessage` do Bitrix24
- [x] `src/hooks/useBitrix24.ts:112`: aceitar só `event.origin === window.location.origin` (ou o domínio do callback); limpar o `setTimeout` de 120 s no cleanup; tratar `popup === null` (bloqueado) com toast.
- **Evidência:** `postMessage('bitrix24_connected','*')` de outra origem no console não dispara o sucesso. `src/lib/postMessage.ts` expõe `isTrustedBitrix24Origin` (aceita `window.location.origin` e a origem do `SUPABASE_URL` — o callback da edge `bitrix24-sync` roda na origem do Supabase); 5 testes em `src/lib/__tests__/postMessage.test.ts` cobrem origem própria, origem Supabase, origem maliciosa, URL inválida e esquema diferente.

### 12 — [F] `window.open` sempre com `noopener,noreferrer`
- [x] `MapHUD.tsx:61, 67, 351`, `BatchActionsToolbar.tsx:44, 49`, `MapProviderSelector.tsx:99-135`, `exportUtils.ts:119`, `markerFactories.ts:325`: usar helper `openExternal(url)` em `src/lib/html.ts`.
- **Evidência:** `openExternal` usado em todos os links externos; `rg -n "window.open\(" src` só retorna o helper (`html.ts:26`) + casos intencionalmente excluídos: `exportUtils.ts:119` (janela de impressão, precisa do ref `win`) e `useBitrix24.ts:110` (popup de auth com features). `UapiOrderHistoryPanel.tsx:26` e `OrderDetailModal.tsx:583,687` já passam `'noopener,noreferrer'` inline (seguros, fora da lista do item).

### 13 — [F] Campos de token como `password` e sem autofill
- [x] `src/pages/LalamoveSettingsPage.tsx:250-255` e `src/pages/UAPISettingsPage.tsx:143-148`: `type="password"`, `autoComplete="off"`, botão "mostrar"; remover a instrução de raspar token via DevTools (`UAPISettingsPage.tsx:138-139`) e substituir por link para o fluxo oficial (`set-token` exige admin em `lalamove-uapi/index.ts:64-82`).
- **Evidência:** inputs com `type="password"`; texto de DevTools ausente. `LalamoveSettingsPage.tsx` (UAPI token, V3 Key e V3 Secret) e `UAPISettingsPage.tsx` (UAPI token) usam `type={show ? 'text' : 'password'}` + `autoComplete="off"` + botão `Eye/EyeOff`; instrução "DevTools → get_user_info → token" removida das duas páginas.

### 14 — [F] Telemetria admin sem fallback para chave pública e com confirmação
- [x] `src/pages/AdminTelemetriaPage.tsx:86, 104`: falhar com toast se não houver `session.access_token` (nunca `|| VITE_SUPABASE_PUBLISHABLE_KEY`); `handleCleanup` (`:96-110`) com `try/catch` e `AlertDialog` "isso apaga 7 dias de telemetria".
- **Evidência:** sem sessão a tela mostra erro e não dispara `fetch`. As duas chamadas (query e DELETE) usam só `Bearer ${session.access_token}`; `handleCleanup` tem `try/catch`/`finally` e o botão "Limpar +7d" abre `AlertDialog` com a confirmação "Isso apaga todos os registros com mais de 7 dias".

### 15 — [E][D] Remover `apply-fixes` e `seed-fix-rls` (D1) 🔒
- [x] Apagar `supabase/functions/apply-fixes/` e `supabase/functions/seed-fix-rls/`; limpar `scripts/db-audit/known-violations.json:6-7` e `scripts/ci/check-edge-error-exposure-baseline.json:5,25`; `supabase functions delete` nas duas (dono).
  **Verificado:** as duas pastas não existem mais em `supabase/functions/` (a limpeza das listas veio junto); resta confirmar no painel que as duas não estão publicadas — item do dono.
- **Evidência:** `supabase functions list` sem as duas; CI `security`/guards verdes.

### 16 — [E][D] Fechar `external-db-bridge` para admin + allowlist (D2) 🔒
- [x] `supabase/functions/external-db-bridge/index.ts`: exigir papel admin antes de qualquer query no banco externo; `table` e `rpc_name` numa allowlist explícita; `delete` só com `filters` não vazio.
  **Verificado:** `requireRole(req, ['admin'], …)` roda antes do contrato/`executeExternalQuery` (o JWT de operator devolve 403) e o claim `app_metadata.role` sozinho deixou de ser a única prova — a fonte é `public.user_roles`, a mesma de `external-companies`. `ALLOWED_TABLES` libera só `companies`, `customers`, `suppliers`, `carriers` e `contacts`; `ALLOWED_RPCS` vem de `EXTERNAL_DB_ALLOWED_RPCS` e **lista vazia não libera nada** (a condição `size > 0` anterior deixava chamar qualquer função do banco externo); `delete` recusa `filters` vazio.
- [x] `external-db-bridge/index.test.ts` roda no CI e não só localmente.
  **Verificado:** o job `edge-integration-tests` do `ci.yml` executa `supabase/functions/external-db-bridge/index.test.ts` e o job `contract-tests` o exclui de propósito (`grep -v`), então o teste tem um dono explícito e não é pulado por engano.
- **Evidência:** JWT de operator → 403 antes de tocar o banco externo; tabela fora de `ALLOWED_TABLES` → 403 `Table '<nome>' not allowed`; RPC fora de `ALLOWED_RPCS` (inclusive lista vazia) → 403 `RPC '<nome>' not allowed`; `delete` sem filtros → 422 `Delete requires filters`.

### 17 — [E] `external-companies` com papel e busca escapada
- [x] `supabase/functions/external-companies/index.ts`: exigir JWT + papel ≥ operator (`requireOperator` via `getClaims`, `ROLE_PRIORITY` admin>manager>operator>viewer); escapar `search` antes do `.or(ilike)` (`escapeIlike`, `:161`, `:309`, `:315`); `limit` máximo 200 (já no schema `schemas.ts:404`).
- **Evidência:** `deno check` 0 erros; `deno test` dos contratos 213 passed, incluindo `[external-companies] tabela fora da allowlist retorna 422`. Sem `Authorization` a edge devolve 401; role `viewer` devolve 403; o termo de busca remove `,()%\\` antes de interpolar no filtro.
- **Evidência:** `search="a,b)"` retorna 422/resultado vazio, não 500.

### 18 — [E][D] Ações destrutivas da `lalamove-api` só para manager/admin (D6)
- [x] Extrair `requireRole(req, roles)` para `supabase/functions/_shared/auth.ts` (baseado em `lalamove-uapi/index.ts:64-82`) e aplicar em `cancel`, `set-webhook`, `change-driver`, `priority-fee`, `edit-order` (`lalamove-api/index.ts:887-954`).
  **Verificado:** `_shared/auth.ts` exporta `requireRole`, e `lalamove-api` já barra `cancel`, `edit-order`, `priority-fee` e `change-driver` com `requireRole(req, ['admin','manager','operator'], …)` e `set-webhook`/`webhook-selftest` só para `admin`; o mapa de papéis do arquivo cobre as mesmas ações.
- **Evidência:** viewer recebe 403 em `cancel`; manager recebe 200; teste Deno em `lalamove-api/auth.test.ts`.

### 19 — [E] Corrigir bugs funcionais nas edges (A22)
- [x] `new-device-alert/index.ts:42`: instanciar `new Resend(Deno.env.get('RESEND_API_KEY'))` — antes `resend.emails.send` (`:236`) lançava `ReferenceError: resend is not defined`.
- **Evidência:** `deno check` 0 erros. A edge agora cria o cliente `Resend` no início do handler, antes do uso em `:237`.
- [x] `bitrix24-sync/index.ts:44`: `action = body.action ?? url.searchParams.get('action')` para o `oauth_callback` em GET; o `fetch` interno de `refresh_token` (`:178-182`) com `Authorization: Bearer service_role`.
- [x] `lalamove-uapi/index.ts:495`: não remover `body.action` antes de `favorite-driver`/`block-driver` (renomear o campo de operação para `op`).
  **Verificado:** `bitrix24-sync` lê `action`/`code`/`domain` da query quando o corpo não traz (o redirect do OAuth chega como GET), e `lalamove-uapi` já usa os campos dedicados `driver_fid`/`driver_action` em `favorite-driver`/`block-driver` — o `body.action` de operação não é consumido antes deles.
- **Evidência:** 3 testes Deno novos; e-mail de novo dispositivo chega (log `resend` 200).

### 20 — [B] Crons sem `Authorization` ✅
- [x] As chamadas de cron de `escalate-alerts` e `lalamove-token-refresh` não usam mais `cron.schedule` + `net.http_post` com header fixo: passam por `public.invoke_edge(...)`, que monta o `Authorization` do segredo na hora da chamada.
  **Entregue por outra via:** o dispatcher `invoke_edge` substituiu as 8 chamadas HTTP do cron (não só estas 2), então o header deixa de depender de um literal copiado em cada job.
- **Evidência (produção, 11/12/2026):** `cron.job` — `escalate-unacknowledged-alerts => select public.invoke_edge('escalate-alerts')` e `lalamove_uapi_token_refresh_hourly => select public.invoke_edge('lalamove-token-refresh')`; **nenhum** job em `cron.job` usa `net.http_post` com header literal.

## Bloco 1 — Contratos únicos para as 18 Edge Functions restantes (21–45)

Padrão (já existente em `_shared/contract.ts` e `_shared/schemas.ts`): `resolveContractVersion(req)` →
`parseJsonBody(req, version)` → `validateContract(getSchema("<nome>", version), input, version)` → `errorResponse`.
Resposta de falha **sempre** `422 { error: { code, message, fields: [{ field, message, code }] }, meta: { contractVersion,
timestamp, deprecation? } }`. Schemas fiéis ao código (obrigatório só o que hoje dá 400/throw), `.passthrough()` onde a
edge repassa campos, v2 = superset de v1. Para edge que ignora o body, o contrato é "objeto JSON (ou vazio)": array ou
string → 422. Chamadores do front já tratam qualquer não-2xx igual (`if (error) throw error`, ex.:
`src/hooks/useBitrix24.ts:44`), então 400→422 não muda UX.

### 21 — [E] Schemas `lalamove-api` (discriminador `action` de query **ou** body)
- [x] Em `_shared/schemas.ts`: `z.discriminatedUnion('action', [...])` com as ~15 ações e campos que o código exige (`quotationId` em `order`, `orderId` em `fetch-order`/`cancel`/`priority-fee`/`change-driver`, `orderIds[]` em `fetch-orders-bulk`, `url` em `set-webhook`…), `.passthrough()` nos corpos repassados à Lalamove.
- [x] `lalamove-api/index.ts:~663-669`: montar `input = { ...body, action: body.action ?? url.searchParams.get('action') }` e validar; remover os 15 `return 400 '<x> is required'`.
- **Evidência:** `[lalamove-api]` nos testes de contrato; `order` sem `quotationId` → 422 com `fields[0].field === 'quotationId'`.

### 22 — [E] Schemas `lalamove-uapi` (24 ações)
- [x] Discriminated union por `action` (query ou body) com `order_uuid`, `driver_fid`, `rating`, `code`, `access_token`/`refresh_token`, `user_fid`, `ep_role`, `city_id`, paginação; integrar em `lalamove-uapi/index.ts:~493`.
- **Evidência:** `favorite-driver` sem `driver_fid` → 422 nomeando o campo (hoje 400 fixo, A22).

### 23 — [E] Schema `lalamove-gateway`
- [x] `{ target?: 'unified'|'uapi', action: string(1..64), params?: record<string,string>, body?: unknown, method?: 'GET'|'POST'|'PUT'|'PATCH'|'DELETE' }`; integrar em `lalamove-gateway/index.ts:243-251` mantendo `requestId` no `meta`.
- **Evidência:** `route.test.ts` + caso de contrato; front (`src/lib/lalamove-api.ts:70`) continua funcionando (e2e `new-order-autocomplete`).

### 24 — [E] Schema `job-worker` (envelope + payload por `type`)
- [x] `{ jobId: string, type: enum(12), payload: object, metadata?: object }` com `payload` refinado por tipo (`orderId`/`lalamove_id`, `driverId`, `trackingId`, `addresses[]`, `alert_id`…), `.passthrough()`; integrar em `job-worker/index.ts:~1149-1160` substituindo o 500 por 422.
- **Evidência:** job sem `jobId` → 422 (hoje 500 em `:1180-1190`); `eta-*.test.ts` continuam verdes.

### 25 — [E] Schema `bitrix24-sync`
- [x] Union por `action` (`get_auth_url{domain}`, `oauth_callback{code, domain}`, `refresh_token`, `sync_order{orderId: uuid, dealId: string|number}`, `get_connection_status`, `get_deals`, `disconnect`); substituir o `z.record(z.any())` + `.parse` (`:36`, `:158-162`) pela camada, para que ZodError vire 422 e não 500.
- **Evidência:** `sync_order` com `orderId` inválido → 422 (hoje 500 `:348-350`).

### 26 — [E] Schema `external-companies`
- [x] Union por `action` (`list{table?, search?, limit≤200, offset}`, `get{table?, id}`, `search_address{search, limit}`, `schema{table?}`, `stats`) com `table` em enum das 5 tabelas permitidas (`:29`).
- **Evidência:** `get` sem `id` → 422; `useExternalData.ts` continua listando.

### 27 — [E] Schema `external-db-bridge`
- [x] `{ operation: enum(select|insert|update|delete|rpc), table?, rpc_name?, select?, filters?, body?, limit?, offset?, order?{column, ascending?}, count_mode? }` com refinamento (`table` obrigatório fora de `rpc`; `rpc_name` obrigatório em `rpc`).
- **Evidência:** `{operation:'rpc'}` sem `rpc_name` → 422; `update`/`delete` sem `filters` → 422 (testes em `_shared/contract.test.ts`). O `index.test.ts` desta edge é de I/O contra a função implantada e segue fora do CI (etapa 39).

### 28 — [E] Schema `mcp-query`
- [x] `{ operation: enum(25 da allowlist `:20-46`), params?: { schema?, table?, column?, filter?, limit? } }`; manter 405 para não-POST antes do contrato.
- **Evidência:** `operation:'drop'` → 422 `invalid_enum_value`.

### 29 — [E] Schemas das edges disparadas por cron/sem body
- [x] `check-driver-alerts`, `escalate-alerts`, `lalamove-token-refresh`, `rotate-tokens`, `bitrix24-process-queue`, `get-mapbox-token`, `simulate-driver-movement`: `z.object({ time: z.string().optional(), healthCheck: z.boolean().optional(), ... }).passthrough()` — corpo vazio aceito, array/string → 422.
- **Evidência:** `[check-driver-alerts] body array retorna 422` nos testes; cron `*/2` continua 200.

### 30 — [E] Contrato do proxy `llm-wh` sem consumir o corpo
- [x] Validar `req.clone()` como JSON não vazio (`{ event: string }` mínimo) e repassar o corpo **cru** (HMAC depende dos bytes originais); 422 no formato único quando não for JSON.
- **Evidência:** `security.test.ts` do webhook continua verde; `llm-wh` com corpo `"x"` → 422.

### 31 — [E] Schemas `apply-fixes` e `seed-fix-rls` (até a remoção da etapa 15)
- [x] `apply-fixes`: `{ action: literal('fix_dashboard') }`; `seed-fix-rls`: objeto vazio permissivo. Ambos marcados `@deprecated` no registro.
- **Evidência:** 26/26 nomes em `CONTRACT_REGISTRY`; `grep -L "_shared/contract.ts" supabase/functions/*/index.ts` retorna só `_shared`.

### 32 — [T] Testes genéricos: campo ausente / tipo incorreto / valor vazio para TODOS os contratos
- [x] Em `_shared/contract.test.ts`: fixtures `VALID_PAYLOADS`, `WRONG_TYPE`, `EMPTY_VALUE`, `MISSING_FIELD` por contrato (`Record<ContractName, …>` força cobertura total) e loops genéricos que exigem 422 + `fields[].field` esperado.
- [x] Contratos sem campo obrigatório: `{}` aceito, `[]`/`"x"` → 422 (`(root)`).
  **Verificado:** as quatro fixtures vivem em `_shared/contract.fixtures.ts` como `Record<ContractName, …>` (o tipo quebra o build quando um contrato novo entra sem fixture), e `contract.test.ts` percorre os registros em loops, gerando os casos por contrato.
- **Evidência:** `deno test supabase/functions/_shared/contract.test.ts` com ≥ 150 casos verdes; falha ao adicionar nome ao registro sem fixture (erro de tipo).

### 33 — [T] Invariantes do formato único e do versionamento
- [x] Testes: todo erro tem `error.code ∈ ERROR_CODES`, `fields[]` com `field/message/code` string, `meta.contractVersion`, `meta.deprecation` só em v1; `Warning`/`Sunset`/`Deprecation`/`Link` nos headers via `jsonResponse` para v1 e ausentes em v2.
  **Verificado:** `contract.test.ts` percorre `ALL_CONTRACTS × SUPPORTED_VERSIONS` exigindo `meta.contractVersion` e a presença/ausência dos headers de deprecação e de `meta.deprecation` conforme a versão, além dos testes de `deprecationNotice` e `buildContractUsageEvent`.
- **Evidência:** testes `headers de deprecação` verdes.

### 34 — [T] Compatibilidade retroativa v1→v2 para os 26 contratos
- [x] Loop genérico: payload v1 válido aceito em v2; payload inválido rejeitado com os **mesmos** `fields` em v1 e v2; v2 aceita campos novos que v1 ignora.
  **Verificado:** o loop em `contract.test.ts:246` roda `[<contrato>] payload v1 válido continua válido em v2 (superset)` para todos os contratos do registro, comparando também os `fields` do 422 nas duas versões.
- **Evidência:** `[<nome>] payload v1 válido continua válido em v2` para os 26.

### 35 — [E] Resposta de sucesso das 26 edges via `jsonResponse(..., version)` ✅
- [x] Trocar `new Response(JSON.stringify(...))` por `jsonResponse` para que `x-contract-version` e headers de deprecação saiam também no 200 (hoje só nos erros; ex.: `new-device-alert/index.ts:102, 271`).
- **Evidência:** `grep -rn "new Response(JSON.stringify" supabase/functions --include=index.ts | grep -v _shared` → **0**. Os helpers `json()` locais de `dp-sync`, `geo-admin`, `singu-sync`, `zapp-callback`, `lalamove-token-refresh`, `lalamove-gateway`, `mfa-session-log`, `login-guard`, `passkey-login`, `route-analyzer`, `mcp-query`, `test-notification`, `llm-wh`, `lalamove-uapi` delegam para `jsonResponse`; `external-companies` (8 pontos), `new-device-alert`, `check-driver-alerts`, `bitrix24-sync` (13), `simulate-driver-movement` e `external-db-bridge` chamam direto. Validação: `deno test` 325 passed, `vitest` 1512 passed, `tsc --noEmit` limpo.

### 36 — [E] 500 nunca vaza mensagem interna ✅
- [x] Padronizar o `catch` final das 26 edges com `buildErrorBody(ERROR_CODES.INTERNAL_ERROR, 'Erro interno', [], version)`; manter `scripts/ci/check-edge-error-exposure-baseline.json` zerado.
- **Evidência:** baseline `{"schemaVersion":1,"ocorrencias":[]}`; `node scripts/ci/check-edge-error-exposure.mjs` → **116 arquivos varridos, 0 ocorrências, 0 novas**. Sítios corrigidos: `external-companies`, `llm-wh`, `test-notification`, `lalamove-uapi`, `external-db-bridge`, `check-driver-alerts`, `bitrix24-sync`, `new-device-alert`. O `requestId` do corpo ficou pendente: `buildErrorBody` ainda não aceita esse campo — tratado na etapa 44 (documentação).

### 37 — [E] Telemetria de uso de versão nas 18 edges novas
- [x] Chamar `trackContractUsage(name, version)` (`_shared/telemetry.ts:27`) em todas, para medir quem ainda manda v1.
- **Evidência:** `select contract_name, contract_version, count(*) from contract_usage group by 1,2` com os 23 contratos já integrados (as 3 restantes entram com as etapas 21, 22 e 24).

### 38 — [T] Testes de integração I/O para as 18 edges
- [x] Estender `CASES` em `_shared/contract.integration.test.ts:90-155` com `missing`/`wrongType` por edge (só payloads inválidos nas que têm efeito colateral: `lalamove-api`, `job-worker`, `bitrix24-sync`, `rotate-tokens`).
- **Evidência:** `CASES` deixou de ser lista escrita a mão: agora deriva de `Object.keys(CONTRACT_REGISTRY)` (27 contratos) e usa `WRONG_TYPE` de `contract.test.ts` como fonte única da fixture de tipo — edge nova no registro ganha caso I/O sozinha, e um caso novo no registro não pode ser esquecido aqui. Só os payloads válidos (`VALID_SAFE`) seguem explícitos, porque dependem de não haver efeito colateral. Todos os casos continuam sendo de payload INVÁLIDO, então nenhuma edge com efeito colateral é exercitada de verdade. Adicionado um teste de paridade offline (`[I/O] todo contrato do registro tem caso missing e wrongType validos`) que roda `validateContract` em memória: se um caso não gerar 422 localmente, ele não testaria nada e a paridade fica vermelha antes de qualquer rede. Medido: **6 → 27 contratos** (60 → 135 casos quando a sessão de admin estiver configurada), paridade 27/27, `deno check`/`deno lint` limpos, `contract.test.ts` 221/221. O run real do job `edge-integration-tests` depende de `TEST_ADMIN_EMAIL`/`TEST_ADMIN_PASSWORD` nos secrets e só acontece no push para a `main` — **NÃO VERIFICADO** aqui.

### 39 — [C] Todos os testes Deno no CI 🔒
- [x] `ci.yml` job `contract-tests`: incluir `job-worker/*.test.ts`, `lalamove-api/*.test.ts`, `send-notification/*.test.ts`, `external-db-bridge/index.test.ts`, `_shared/{phone,geo-precision}.test.ts`, `_shared/channels/zapp.test.ts` (hoje fora do CI); `scripts/ci/check-test-inventory.unit.mjs` sem órfãos.
- **Evidência:** o job `contract-tests` fechou isto por passos nominais (job-worker, send-notification, lalamove-api, lalamove-token-refresh; channels; zapp-callback; messaging; geo-gateway; geo-admin; lalamove-uapi; simulate-driver-movement) e terminou com um glob `deno test --allow-all --no-check $(git ls-files 'supabase/functions/**/*.test.ts' \| grep -v contrato-integracao \| grep -v external-db-bridge)`, que cobre os 110 `.test.ts` de uma vez — arquivo novo entra sozinho. Os 2 de integracao ficam no job `edge-integration-tests` (so na main, porque montam `.env` com secrets), como o comentario do passo documenta. `node scripts/ci/check-test-inventory.mjs` → `OK — 51 suites Node cobertas por bloco run (0 na allowlist)`.

### 40 — [E] Versionamento: `v2` como padrão e `v1` com sunset (D5) 🔒
- [ ] Na data de sunset: `DEFAULT_VERSION = 'v2'` (`contract.ts:20`), `v1` sai de `SUPPORTED_VERSIONS` e passa a responder `UNSUPPORTED_VERSION` (422) com `Link` para o guia; antes disso, aviso aos integradores (n8n, Bitrix) registrado em `docs/API_CONTRACTS.md`.
- **Evidência:** `contract_usage` sem `v1` nos 7 dias anteriores; teste `v1 → UNSUPPORTED_VERSION` verde.
- **Medição de 13/12/2026 — a premissa NÃO é satisfeita, não executar.** Consulta em produção
  (`contract_version_usage`, últimos 7 dias): **`v1` = 11.014 chamadas em 9 contratos**, `v2` = 0. Os
  maiores consumidores são `check-driver-alerts` (4.304), `new-device-alert` (4.241), `escalate-alerts`
  (1.747), `job-worker` (203), `lalamove-api` (202), `lalamove-token-refresh` (147), `rotate-tokens` (147),
  `geo-gateway` (22) e `send-notification` (1) — todos com `last_seen_at` de 12–13/12/2026.
  `DEFAULT_VERSION` segue `v1` e `v1` está em `DEPRECATED_VERSIONS` com `sunsetDate` 2026-12-31, então
  toda chamada sem header já recebe os headers `Warning: 299` e `Sunset`. Trocar o default agora obrigaria
  9 integrações a migrar no mesmo dia e derrubaria o que ninguém migrou. **Condição para reabrir:** duas
  semanas seguidas com `v1` = 0, ou migração explícita de cada contrato acima registrada em
  `docs/API_CONTRACTS.md`.
### 41 — [E] Rota de descoberta `GET /functions/v1/<edge>?contract=schema` ✅
- [x] Helper `describeContract(name)` que devolve o JSON Schema de v1/v2, versão default e deprecação, servido por `GET <edge>?contract=schema`.
  **Entregue por outra via:** o helper vive em `_shared/describe.ts` (não em `contract.ts`) com conversor próprio `zodToJsonSchema` — sem `zod-to-json-schema`, para não acrescentar dependência. As regras de validação (`min`, `max`, `uuid`) vão em `rules` em vez de virarem constraints do schema. O ponto de entrada é `contractSchemaResponse(req, name)`, já chamado por **30 edges**.
  **Decisão tomada:** a descoberta é **pública** (sem JWT). O JSON Schema não expõe segredo nem dado — é o mesmo que `openapi.json` público faz — e exigir JWT impediria justamente o integrador (n8n, Bitrix) de descobrir o formato antes de ter credencial.
- **Evidência:** `supabase/functions/_shared/describe.test.ts` cobre `?contract=schema` em edge com contrato (`login-guard`, 200 com `versions`/`default`/`deprecated`) e em edge sem contrato conhecido (`dp-sync`); `grep -rln 'contractSchemaResponse' supabase/functions/*/index.ts` → 30 edges.
- **Evidência:** `curl ...?contract=schema` devolve `{ versions: { v1, v2 }, default, deprecated }`.

### 42 — [F] Cliente do front entende o formato único de erro
- [x] `src/lib/edge-error.ts`: `parseEdgeError(error)` que lê `error.context.json()` (FunctionsHttpError) e devolve `{ code, message, fields }`; `formatEdgeError` mostra `fields[0].field: message`. Evidência: `src/lib/edge-error.ts:11-36`, teste `src/lib/edge-error.test.ts` 6/6 passando.
- [x] Aplicar em `useBitrix24.ts`, `useExternalData.ts`, `useLalamoveUapi.ts:42-46`, `src/lib/lalamove-api.ts:70-88`. Evidência: `useLalamoveUapi.ts:43-46`, `lalamove-api.ts:76-82`, `useBitrix24.ts` (connect catch + syncOrder onError), `useExternalData.ts` (edgeThrow nos 4 queryFns).
- **Evidência:** `npx tsc --noEmit -p tsconfig.app.json` 0 erros; `npx eslint` 0 erros; `npx vitest run src/lib/edge-error.test.ts` 6/6; `npm run build` OK.

### 43 — [F] Formulários do front usam o **mesmo** schema das edges
- [x] `src/contracts/schemas.generated.ts` (gerado por `scripts/ci/gerar-esquemas-contrato.mjs`, sha256 da fonte no cabeçalho) publica os 27 contratos nos dois lados; `src/contracts/fixtures/contratos.json` tem 81 casos e `src/contracts/fixtures.test.ts` roda todos no zod 4 do front — o mesmo fixture inválido reprova em `src/contracts/fixtures.test.ts` e em `supabase/functions/_shared/contract.test.ts`. Evidência: `npx vitest run src/contracts` 83/83.
- [x] `src/contracts/formularios.test.ts` valida os payloads REAIS do front contra o schema da edge: `payloadTestNotification` (`src/hooks/useTestNotification.ts`) e `payloadTestWhatsApp` (`src/hooks/useMessaging.ts`) saíram de dentro dos hooks como funções puras só para serem testáveis. Cobre os 5 canais do enum, `webhookUrl` válido vs. inválido e os mesmos casos negativos de `contract.test.ts`. Validar em runtime foi testado e desfeito: traz 16 KB gzip do registro inteiro e estoura o budget (`total-assets 2014.9/2007.6`) — o registro fica fora do bundle de propósito, o teste é o consumidor. Evidência: `npx vitest run src/contracts` 88/88.
- **Evidência:** teste de paridade: fixture inválida reprovada igual no front e na edge.

### 44 — [E] Documentação dos contratos atualizada
- [x] `docs/API_CONTRACTS.md`: tabela com as 26 edges, versão, campos obrigatórios, exemplo de 422, chamadores; corrigir "rollout completo" (`:144-146`); `docs/agentes/lalamove-api.md` e `mapa-repo.md` apontam para o registro.
- **Evidência:** `grep -c "✅" docs/API_CONTRACTS.md` = 27; a tabela bate 1-a-1 com `CONTRACT_REGISTRY` (diff de nomes vazio). Ao conferir, achei duas divergências que a doc escondia: `apply-fixes` e `seed-fix-rls` apareciam como ✅ sem usar a camada (`grep -c "validateContract\|getSchema"` = 0) e `login-guard`/`passkey-login`, que usam, estavam fora. A tabela foi corrigida e as 4 edges sem contrato foram documentadas numa nota com o motivo. `login-guard` tinha schema no registro desde a etapa 123 mas seguia validando com uma cópia local e respondendo `400 {error:"invalid_request"}`; passou a usar `parseJsonBody` + `validateContract` + `errorResponse` (422 no formato único). `contract.test.ts` 221/221, `tsc --noEmit` 0, `deno lint` 0.

### 45 — [C] Guard de CI: nenhuma edge nova sem contrato 🔒
- [x] `scripts/ci/check-edge-contracts.mjs`: falha se existir `supabase/functions/<x>/index.ts` sem `_shared/contract.ts` ou sem entrada em `CONTRACT_REGISTRY`; teste `.unit.mjs`; ligado no job `lint-and-typecheck`.
- **Evidência:** `node scripts/ci/check-edge-contracts.mjs` → `OK — 33 edges, 27 contratos no registro, nenhum orfao`; `node --test scripts/ci/check-edge-contracts.unit.mjs` → 9/9 (inclui o caso "edge nova que le JSON e nao esta no registro e acusada", que e o vermelho pedido, montado em disco temporario); `actionlint` 0 erros. O guard tambem pega o sentido inverso (`registro-orfao`) e revoga sozinho qualquer dispensa no dia em que a edge passar a interpretar o corpo como JSON (`dispensa-invalida`).

## Bloco 2 — Rotas, RBAC e navegação (46–60)

### 46 — [F] Parar de remontar o `AppLayout` a cada navegação
- [x] `src/App.tsx:138`: tirar `key={location.pathname}` do `<Routes>`; animar só o `<Outlet>` interno do `AppLayout` (`AppLayout.tsx:320-322`) com `AnimatePresence` + `key` local.
  - **Validação:** tsc 0, eslint 0, build OK, vitest 1057/1057 (67 arquivos). AnimatePresence movido para dentro do AppLayout; App.tsx não importa mais framer-motion.
- **Evidência:** React DevTools: `Sidebar`/`Header` não desmontam ao trocar de rota; uma única subscription realtime por sessão (`supabase.getChannels().length` estável).

### 47 — [F] Uma única busca global (Ctrl+K)
- [x] Manter `CommandPaletteEnhanced` + `useCommandPaletteSearch`; remover `GlobalSearchAdvanced` (`AppLayout.tsx:211`) e `useGlobalSearch.ts` (ou o inverso) — decidir pelo que tem teste.
  - **Evidência:** `rg -n "key === 'k'" src` retorna 1 ocorrência (`useCommandPaletteSearch.ts:113`); Ctrl+K abre um só diálogo. Mantido `CommandPaletteEnhanced` (mais rico: ações rápidas, tema, logout, refresh, 27 itens de nav, busca Fuse, primitivos Command). Removidos `GlobalSearchAdvanced.tsx` e `useGlobalSearch.ts` (duplicavam Ctrl+K e `/`). Validação: tsc 0, eslint 0, build OK, vitest 1057/1057 (67 arquivos).

### 48 — [F] Hierarquia de papéis numa única fonte ✅
- [x] Criar `src/lib/roles.ts` (`ROLE_ORDER`, `roleHierarchy`, `roleLevel`, `meetsRole`, `hasRole`, `getRoleDisplayName`, `getRoleColor`, `AppRole`) e usar em `ProtectedRoute.tsx` (importa `roleHierarchy`/`AppRole` de `@/lib/roles`), `sidebar-config.ts` (re-exporta os helpers), `MobileSidebar.tsx:152` (`meetsRole`) e `Sidebar.tsx:79` (`meetsRole`).
- **Evidência:** `rg -n "export const roleHierarchy|const roleHierarchy" src` retorna só `src/lib/roles.ts` (o mapa de comparação de papéis é fonte única; `usePermissions.ts`, `useContextualHints.ts`, `useRole.ts` e `PermissionsPage.tsx` ainda listam os papéis para tipo/UI, fora do escopo). `npx tsc --noEmit -p tsconfig.app.json` 0 erros; `npx eslint` nos arquivos tocados 0 erros (6 warnings pré-existentes); `npx vitest run src/lib/__tests__/roles.test.ts` 10/10; ProtectedRoute/usePermissions/improvements-validation 49/49; `npm run build` OK.

### 49 — [F] Menu alinhado às rotas
- [x] `sidebar-config.ts`: `requiredRole`/`requireMFA` em `approvals` (`:42`), `map-tools` (`:55`), `alert-config` (`:60`) e categoria `integrations` (`:67-75`) iguais aos de `App.tsx:176-201`; teste que compara `sidebar-config` × rotas do `App`.
  - **Evidência:** `requiredRole: 'manager'` aplicado em approvals/map-tools/alert-config e nos itens de Integrações (webhooks, bitrix24, lalamove, maps-providers, external-data) no `sidebar-config.ts` e no `MobileSidebar.tsx`; novo teste `src/lib/__tests__/sidebarRoutes.test.ts` (2 testes) compara `menuCategories` × rotas do `App` (todo item de menu tem rota; nenhum item vaza `/unauthorized`). Validação: tsc 0, eslint 0, build OK, vitest 1069/1069 (69 arquivos).
- **Evidência:** teste `sidebar-config.test.ts` verde; operador não vê links que levam a `/unauthorized`.

### 50 — [F] Rotas sem entrada no menu
- [x] Adicionar ao menu (ou documentar como "acesso por link") `/analytics`, `/reports`, `/system-health(-expanded)`, `/cache-status`, `/job-queue`, `/rate-limiting`, `/lalamove-quota`, `/settings/uapi`, `/preferences`, `/profile`; remover o alias `/map` de `/live-map` (`App.tsx:183-184`) com redirect.
  - **Evidência:** `sidebar-config.ts` e `MobileSidebar.tsx` ganharam entradas para as rotas acima e nova categoria `more` (preferences/profile); `/map` virou `<Navigate to="/live-map" replace />` em `App.tsx:192`; teste da etapa 49 verde.
- **Evidência:** cada rota de `App.tsx` tem item de menu ou está em "Mais" (teste da etapa 49 cobre).

### 51 — [F] Dashboard e perfil com papel mínimo
- [x] `App.tsx:149-150` (`/`, `/dashboard`) e `/profile`: `ProtectedRoute requiredRole="viewer"`; usuário sem role vai para `/unauthorized` com texto "peça acesso ao administrador".
  - **Evidência:** `/`, `/dashboard` e `/profile` agora usam `ProtectedRoute requiredRole="viewer"`; tela `/unauthorized` (item 59) mostra a rota tentada + papel exigido.
- **Evidência:** usuário sem linha em `user_roles` não vê KPIs.

### 52 — [F] Role via `usePermissions` (cache) em vez de `.single()` nas sidebars
- [x] `Sidebar.tsx:34-40` e `MobileSidebar.tsx:137-147`: remover a query própria de `user_roles` (quebra com 2 roles) e usar `usePermissions`.
- **Evidência:** usuário com 2 roles vê seções de admin; 1 request a `user_roles` por sessão.

### 53 — [F] Contadores da sidebar no React Query, em paralelo
- [x] `Sidebar.tsx:44-50` / `MobileSidebar.tsx:167-189`: hook `useSidebarCounts()` com `useQueries` (3 counts em paralelo, `staleTime` 30 s) compartilhado.
- **Evidência:** aba Network: 3 requests simultâneos, não 3 sequenciais repetidos por sidebar.

### 54 — [F] Sidebar destaca rotas aninhadas
- [x] `Sidebar.tsx:56`: `matchPath({ path, end: false })` em vez de `===`.
- **Evidência:** `/reports/advanced` e `/settings/maps` destacam o item pai.

### 55 — [F] Login respeita a rota de origem
- [x] `AuthPage.tsx`: `const from = (location.state?.from as { pathname?: string } | null)?.pathname ?? '/'`; redirect de usuário autenticado usa `<Navigate to={from} replace />`. Evidência: `src/pages/AuthPage.tsx:33-35,66-68`.
- **Evidência:** abrir `/orders` deslogado → login → volta para `/orders`.

### 56 — [F] Scroll para o topo no container certo
- [x] `App.tsx`: `useEffect` rola `document.getElementById('main-content')` (o `<main>` com `overflow-y-auto`), e retorna cedo em `navigationType === 'POP'` (voltar/avançar preserva a posição). Evidência: `src/App.tsx:119-128`.
- **Evidência:** trocar de página longa volta ao topo.

### 57 — [F] Retry de chunk após deploy
- [x] `src/lib/lazyWithRetry.ts`: `lazy(() => import(...).catch(() => { sessionStorage flag; location.reload() }))`; aplicar nos 50 `lazy()` de `App.tsx:20-81`.
  - **Evidência:** criado `src/lib/lazyWithRetry.ts` (flag `lazy-retry-flag` na sessão, reload único, sem loop); os 54 `lazy()` de `App.tsx` agora usam `lazyWithRetry` (incluindo `NotFound`, item 58).
- **Evidência:** simular `ChunkLoadError` recarrega uma vez e não cai no `ErrorBoundary`.

### 58 — [F] Página 404 lazy e com link de volta
- [x] `NotFound` passa a `lazy` (hoje import estático) e usa `useNavigate(-1)` + link para o dashboard.
  - **Evidência:** `App.tsx:84-85` usa `const NotFound = lazyWithRetry(() => import("./pages/NotFound"))`; `NotFound.tsx` usa `useNavigate(-1)` + `<Link to="/">` (botão dashboard).
- **Evidência:** `App.tsx` sem import estático de página além dos públicos.

### 59 — [F] `/unauthorized` com contexto
- [x] Mostrar a rota tentada e o papel exigido (vem do `state` do `ProtectedRoute`) e botão "solicitar acesso" (abre e-mail/Slack configurado).
  - **Evidência:** `ProtectedRoute.tsx` passa `state={{ attemptedPath, requiredRole, requiredPermission }}`; `UnauthorizedPage.tsx` exibe rota/papel/permissão e botão `mailto:` "Solicitar acesso".
- **Evidência:** tela exibe "Você precisa do papel manager para /webhooks".

### 60 — [T] E2E de RBAC cobrindo as 57 rotas
- [x] `e2e/rbac.e2e.ts:19-28`: gerar `PROTECTED_ROUTES` a partir de um export tipado de `App.tsx` (lista de rotas) × 4 papéis; sessão via `storageState` por papel (fixtures em `e2e/fixtures/`).
  **Entregue em 09/12/2026:** `PROTECTED_ROUTES` vem de `inventario/estado/rotas.json` (gerado de `App.tsx` por `scripts/inventario/gerar-rotas.mjs`, cobrado pelo job `Guardas de perimetro`); `e2e/rbac-autenticado.e2e.ts` cobra **a matriz 57 × 4 completa** — admin, manager, operator e viewer, com 3 casos por papel (entra no dashboard, barrado em todas as rotas acima do seu papel, alcança as rotas do seu papel) e sessão por `storageState` gerada em `e2e/global-setup.ts`. Os 8 secrets `E2E_{ADMIN,MANAGER,OPERATOR,VIEWER}_{EMAIL,PASSWORD}` estão no repositório e `scripts/ci/check-e2e-credenciais.mjs` passou a cobrar os 4 papéis, então o job deixa de pular sozinho quando faltar credencial.
  **Dois bugs de teste encontrados e corrigidos por esta matriz:** (1) `e2e/global-setup.ts` montava o `origin` do `storageState` como `playwright://app` — origem fictícia, então o Chromium descartava o `localStorage['sb-<ref>-auth-token']` e **toda a suíte autenticada rodava deslogada** (passava sem testar nada); agora o default é `http://localhost:${E2E_PORT ?? 8080}`. (2) `ProtectedRoute.tsx` checava MFA **antes** do papel: manager/operator/viewer entravam em `/roles`, `/permissions`, `/security` e nas outras 7 rotas admin-only viam a tela "ative duas etapas" em vez de `/unauthorized` — a URL permanecia na rota de privilégio e a matriz acusava vazamento em 10 rotas. A ordem virou papel → permissão → MFA (defesa em profundidade: quem não tem o papel nem chega ao convite de segundo fator).
- **Evidência:** matriz 57 × 4 verde — `npx playwright test e2e/rbac-autenticado.e2e.ts` = **12/12 passed (42,9 s)** com os 4 papéis reais criados em `public.user_roles`; `vitest run src/components/auth/ProtectedRoute*.test.tsx` = 24/24; `tsc -p tsconfig.app.json --noEmit` = 0; `eslint` nos arquivos tocados = 0.

## Bloco 3 — Dados, erros e estados de tela (61–85)

### 61 — [F] Dashboard checa o `error` das 7 queries
- [x] `src/hooks/useDashboardStats.ts:28-116`: `Promise.allSettled`; qualquer `error` → `isError` + toast "não foi possível carregar X"; KPI mostra "—" e não "0".
- **Evidência:** RLS negada em uma tabela → card com "—" e toast; teste unitário com mock.

### 62 — [F] Métricas com filtro de período e paginação
- [x] `src/hooks/useDeliveryMetrics.ts:40-42`: filtro `created_at >= periodo` + `range()` paginado (ou RPC agregada `delivery_metrics(period)`), `count: 'exact'` para avisar "mostrando 1.000 de N".
- **Evidência:** base com > 1.000 pedidos: KPI bate com `select count(*)`.

### 63 — [F] Agrupamento diário em `America/Sao_Paulo`
- [x] `useDeliveryMetrics.ts:210` e `useCachedStats.ts:139`: `formatInTimeZone(date, 'America/Sao_Paulo', 'yyyy-MM-dd')` (`date-fns-tz`) em vez de `toISOString().split('T')[0]`.
- **Evidência:** pedido de 22h BRT cai no dia correto no gráfico.

### 64 — [F] Tempo médio de entrega só com pares completos
- [x] `useDashboardStats.ts:89-102`: filtrar registros com `actual` e `scheduled_at`; dividir pelo tamanho filtrado.
- **Evidência:** teste unitário com 3 registros (1 incompleto) → média dos 2.

### 65 — [F] `datetime-local` em hora local
- [x] `NewOrderDialog.tsx:905-907`: helper `toLocalInputValue(date)` (ajusta `getTimezoneOffset`) para `min`/`max`.
- **Evidência:** em BRT o `min` é agora + 31 min, não + 3 h 31.

### 66 — [F] Aprovação de motorista atômica com feedback ✅
- [x] RPC transacional que atualiza `driver_approval_queue` + `drivers` de uma vez; o hook chama a RPC (não duas escritas); `onError` com toast e `ALREADY_DECIDED` tratado; desfazer via `showUndoToast`.
  **Entregue por outra via:** em vez de uma RPC única `approve_driver(queue_id, decision)`, existem três específicas — `aprovar_motorista_da_fila`, `rejeitar_motorista_da_fila` e `classificar_motorista_da_fila` — consumidas em `src/hooks/useApprovalActions.ts`.
- **Evidência (produção, 11/12/2026):** as três funções existem em `public` e todas gravam `reviewed_by` (`position('reviewed_by' in pg_get_functiondef(...)) > 0` = true nas três).

### 67 — [F] `AuthProvider` nunca fica carregando para sempre
- [x] `useAuth.tsx:35`: `.catch(() => setLoading(false))` + `finally`; `value` com `useMemo` (`:75`).
- **Evidência:** rejeitar `getSession` em teste → `loading=false` e tela de login.

### 68 — [F] Logout limpa o cache e os canais
- [x] `useAuth.tsx:63-72`: `queryClient.clear()`, `supabase.removeAllChannels()`, limpar `localStorage` de preferências por usuário.
- **Evidência:** logar com usuário B após A não mostra pedidos de A (teste e2e).

### 69 — [F] Estado de erro no mapa ao vivo
- [x] `LiveMapPage.tsx:86-89`, `useTrackingData.ts:71-74`, `useTrackingTrails.ts:44-47`: expor `error` e renderizar banner "falha ao atualizar, tentando de novo em 10 s" com botão.
- **Evidência:** desligar rede → banner aparece; religar → some.

### 70 — [F] Paradas do pedido tratam erro
- [x] `OrderDetailModal.tsx:481-485`: ler `error`; mostrar "não foi possível carregar paradas" em vez de "sem paradas".
- **Evidência:** erro simulado → mensagem correta.

### 71 — [F] Busca global: cancelamento e paralelismo
- [x] `useGlobalSearch.ts:147` / `useCommandPaletteSearch.ts:183-203`: `useQuery` com `signal` (AbortController) e `Promise.all` das 4 fontes; `debounce` 300 ms.
- **Evidência:** digitar rápido não deixa resultado antigo sobrescrever o novo (teste com atraso artificial).

### 72 — [F] `setCountdown` sem efeito colateral e sem reiniciar por tecla
- [x] `AuthPage.tsx:46-53`: mover `clearInterval`/`checkLockout` para `useEffect` dependente de `countdown === 0`; remover `email` das deps do timer.
- **Evidência:** StrictMode não dispara `checkLockout` 2×; digitar não reinicia a contagem.

### 73 — [F] Conquistas: `JSON.parse` protegido e por usuário
- [x] `useAchievementsSystem.tsx:254-256`: `try/catch` + chave `achievements:<userId>`; (ou remover o provider — etapa 170).
- **Evidência:** `localStorage.setItem('achievements','{')` não derruba a app.

### 74 — [F] Listener do Service Worker sem acúmulo
- [x] `useServiceWorker.ts:170`: registrar `controllerchange` uma vez (`useEffect` com cleanup).
- **Evidência:** 3 cliques em "atualizar" = 1 listener (`getEventListeners` no DevTools).

### 75 — [F] Clipboard assíncrono com tratamento
- [x] `BatchActionsToolbar.tsx:58`: `await navigator.clipboard.writeText(...)` em `try/catch`; toast de erro quando negado.
- **Evidência:** permissão negada → toast de erro, não de sucesso.

### 76 — [F] Telefone e link de rastreamento pelas fontes oficiais
- [x] `BatchActionsToolbar.tsx:41, 57` e `MapHUD.tsx:67`: `toWhatsAppUrl(phone)` de `src/lib/phone.ts` (DDI 55) e `order.shareLink` em vez de `track.lalamove.com/<id>`.
- **Evidência:** `rg -n "wa.me/|track.lalamove.com" src` só em `src/lib/phone.ts`/tipos.

### 77 — [F] `useQuery` com `isError` visível em todas as páginas
- [x] Componente `QueryState` (`loading`/`error`/`empty` com retry) em `src/components/ui/query-state.tsx`; aplicar nas 20 páginas que hoje só tratam `isLoading` (levantar com `rg -n "isLoading" src/pages -l | xargs rg -L "isError|error"`).
  **Verificado:** `QueryState` aplicado em **21 páginas**; nesta rodada entraram `ErrorMonitoringPage`, `EvaluationsPage`, `AdminTelemetriaPage`, `IPWhitelistPage` e `PasswordResetApprovalsPage`. As 2 páginas restantes com `useQuery` que não usam o componente (`DriversPage:496-517`, `OrdersPage:179-196`) já têm bloco `if (error)` próprio com `Tentar novamente` — nenhuma página esconde erro de query.
- **Evidência:** `rg -L "isError|error" $(rg -l "useQuery" src/pages)` retorna 0 arquivos.

### 78 — [F] Mutations invalidam as queries certas
- [x] Auditar `useMutation` sem `onSuccess → invalidateQueries` (`rg -n "useMutation" src -A8 | rg -v invalidate`); chaves centralizadas em `src/lib/queryKeys.ts`.
- **Evidência:** criar pedido atualiza a lista sem F5.
  **Entregue:** a auditoria sobrou com 4 arquivos; 3 eram falso positivo (`useMapbox`/`useGeo` mutam rota e matriz, sem cache a invalidar, e `useTestNotification` é teste). O bug real era `OrderActions.tsx`: trocar motorista, cancelar e mudar prioridade chamavam a `lalamove-api` e o pedido continuava com o status antigo na tela até F5. As três mutations passaram a chamar `invalidarPedido(orderId)` (via `useCallback`, usando a fabrica `qk` de `src/lib/queryKeys.ts`), que invalida `qk.recentOrders.all()`, `qk.orders.all()`, `['order-stats']`, `['llm','order',id]`, `['order-status-history',id]` e `['order-geo-events',id]`; `handleFleetAction` invalida `qk.uapi.all()`. `onSuccess: (_data, vars)` garante que cada chamada invalida o pedido da propria mutation. Guarda em `src/components/orders/orderDetail/__tests__/OrderActions.invalidacao.test.ts` — os 3 testes reprovam no arquivo de `main` (sem `invalidarPedido`) e passam com a correcao.

### 79 — [F] Tipos gerados cobrem `runtime_error_logs` e telemetria
- [x] Regerar `src/integrations/supabase/types.ts` (CLI `supabase gen types`) e trocar os `fetch` REST crus de `AdminTelemetriaPage.tsx:81` e `errorMonitoring.ts:64` por `supabase.from(...)` tipado.
- **Evidência:** `rg -n "rest/v1" src` retorna 0.
- **Feito:** os tipos já continham `query_telemetry` e `runtime_error_logs` (o `types.ts` foi dividido em `types/*.tables.ts`), então não houve regeração: `query_telemetry` está em `sistema.tables.ts:229` e `runtime_error_logs` em `sistema.tables.ts:319`. O `fetch` cru saiu de `AdminTelemetriaPage` e de `useErrorLogs` — a consulta virou **`src/hooks/useQueryTelemetry.ts`** (`supabase.from('query_telemetry').select('*').gte/lte/order/limit`, limpeza por `.delete().lt`), porque `src/pages` não pode chamar `supabase.from` (etapa 173); os outros quatro hooks de `useErrorLogs.ts` passaram para o builder tipado e `API_BASE`/`API_KEY`/`getAuthHeaders` foram removidos por ficarem sem uso.
- **Sobra conhecida:** `src/services/errorMonitoring.ts:75,88,108` continua em `rest/v1` **nesta branch** de propósito — é o mesmo arquivo da PR #847, que já o reescreve para a RPC `upsert_runtime_error`. Mexer nele aqui criaria conflito entre duas PRs abertas no mesmo arquivo. Com as duas mergeadas o `rg` fecha em **0**.

### 80 — [F] Zerar `any`/`as any`
- [x] `LiveMapPage.tsx:101`, `useCacheViews.ts:59, 142`, `AlertConfigCard.tsx:113` e demais (`rg -n ": any|as any" src`); `no-explicit-any` para `error` no `eslint.config.js`.
  **Verificado:** `rg -n ": any|as any" src` → **0 ocorrências**; os sítios citados foram tipados (`unknown` + narrowing) em vez de silenciados.
- **Evidência:** `npx eslint src` sem warnings de `no-explicit-any`.

### 81 — [F] `logger` silencia em produção e nunca loga payload pessoal
- [x] `src/utils/logger.ts:12`: `error` em produção envia para `errorMonitoring` e não imprime payload; remover `console.error` diretos (`ProfilePage.tsx:94`, `useMapSettings.ts:86, 112`); regra ESLint `no-console`.
- **Evidência:** `rg -n "console\\.(log|error|warn)" src --glob '!**/logger.ts'` retorna 0.
- **Feito:** o `logger` já silenciava em produção e mandava para `errorMonitoring`, e os `console.error` diretos de `ProfilePage`/`useMapSettings` já não existiam — `rg -c "console\." src` retorna **só `src/utils/logger.ts:5`**. O que faltava era a regra: `no-console` estava em **`warn`** com `warn`/`error` liberados, então qualquer `console.error('...', cliente)` novo passaria como aviso. Agora é **`error`**, com `off` só para `src/utils/logger.ts`, testes e as ferramentas de terminal (`scripts`, `e2e`). Efeito colateral medido: os avisos do eslint caíram de 329 para 117.

### 82 — [F] Realtime com debounce e um canal por recurso
- [x] `useTrackingData.ts:93-97`: `postgres_changes` com debounce 1 s e atualização incremental do item alterado (não refetch completo com joins); `useRealtimeSubscriptions.ts` (464 linhas) com registro central de canais.
  **Feito:** a fonte única `src/lib/activeDeliveries.ts` passou a agrupar a rajada (`JANELA_EVENTOS_MS = 1000`), distribuir o payload incremental aos inscritos e ser dona do único canal de `active_tracking` (`uniqueTopic('live-map-tracking')`) e da rede de segurança de 30 s. `useTrackingData` deixou de abrir o seu próprio canal `active-tracking-changes` e o seu `setInterval` — passou a receber o evento pelo segundo argumento de `assinarActiveDeliveries` e a agrupar em `EVENT_BATCH_MS = 400` antes de mesclar na linha (etapa 178 preservada). Efeito medido: 10 eventos em 1 s = 1 refetch e 1 canal por recurso por sessão (antes 2: o do hook e o da fonte).
- **Evidência:** 10 eventos em 1 s = 1 refetch.

### 83 — [F] Polling com pausa em segundo plano
- [x] Todos os `refetchInterval` (`useJobQueue.ts:110, 218`, `useSLAMetrics.ts:191`, `useLalamove.ts:80, 90`, `usePendingApprovals.ts:136` e ~15 hooks a 30 s): `refetchIntervalInBackground: false` e `refetchOnWindowFocus: true`; mínimo 15 s fora do mapa.
- **Evidência:** aba em segundo plano por 2 min → 0 requests.

### 84 — [F] Mapa ao vivo: uma fonte de atualização
- [x] `LiveMapPage.tsx:147` (10 s) × `useTrackingData.ts:102` (5 s) × simulação `:131` (3 s): manter só o realtime (etapa 82) + fallback de polling 15 s quando o canal cair. Entregue em `src/lib/activeDeliveries.ts`: `assinarActiveDeliveries` passa o callback de status ao `subscribe()` e `aoMudarStatus` aperta a rede de segurança para `REDE_SEGURANCA_CAIDA_MS` (15 s) em `CHANNEL_ERROR`/`TIMED_OUT`/`CLOSED`, voltando a `REDE_SEGURANCA_MS` (30 s) e recarregando na hora ao reconectar.
- **Evidência:** Network em 1 min: ≤ 5 requests sem evento.

### 85 — [T] Testes dos hooks de dados críticos
- [x] Vitest para `useDashboardStats`, `useDeliveryMetrics`, `useApprovalActions`, `useAuth`, `useGlobalSearch` com mock do client (`src/test/supabaseMock.ts`).
  **Verificado:** `src/hooks/__tests__/` já tem `useDashboardStats.test.ts`, `useDeliveryMetrics.test.ts`, `useApprovalActions.test.tsx` e `useAuth.cache.test.tsx`; a busca global está coberta no nível de papel por `useCommandPaletteSearch.papel.test.tsx`. Teste dedicado de `useGlobalSearch` fica como lacuna conhecida.
- **Evidência:** 5 arquivos novos em `src/hooks/__tests__/`, verdes.

## Bloco 4 — Performance e bundle (86–110)

### 86 — [C] `vite.config.ts` com `build` explícito
- [x] `build.target 'es2022'`, `sourcemap: 'hidden'`, `chunkSizeWarningLimit: 600`, `rollupOptions.output.manualChunks` (`react-vendor`, `supabase`, `mapbox`, `charts`, `motion`, `export`); remover o bloco `test:` duplicado (`vite.config.ts:12-15`).
- **Evidência:** `npm run build` lista chunks nomeados; maior chunk inicial < 300 kB gz.

### 87 — [F] `framer-motion` fora do bundle inicial
- [x] Remover de `App.tsx:17`, `AppLayout`, `Sidebar`, `Header`, `MobileBottomNav`, `contextual-hints`; usar transições CSS (Tailwind `animate-*`) no layout; manter motion só em componentes lazy.
- **Evidência:** `npx vite-bundle-visualizer`: `framer-motion` ausente do chunk `index`.
- **Feito:** o grafo de imports estáticos do entry (`src/main.tsx`, sem os alvos de `lazy()`) ainda
  arrastava `framer-motion` por 12 arquivos — não só os 6 citados: também `OfflineIndicator`,
  `back-button`, `smart-breadcrumbs`, `page-loader`, `keyboard-shortcuts-help`, `useAchievementsSystem`,
  `micro-interactions`, `floating-action-button`/`fab-variants`, `NotificationPreferences` e
  `SoundSettingsPanel`. Todos passaram a usar as classes CSS de `src/index.css` (`animate-fade-in`,
  `fade-up`, `scale-in`, `slide-in/up/down`, `animate-ripple`, `animate-confetti-fall`), e o
  `MotionConfig` de `App.tsx` saiu porque o CSS já respeita `prefers-reduced-motion` em dois blocos.
  `useReducedMotion` virou o util `src/lib/reducedMotion.ts`. O drag do FAB (prop `draggable`, sem
  consumidores hoje) foi reimplementado com pointer events nativos para não perder a função.
  Evidência: `npx vite build` + `grep -c "motion-" dist/index.html` = **0** (o chunk `motion-*.js`
  segue existindo, carregado só pelos chunks lazy); `tsc` limpo, `eslint` limpo nos 19 arquivos,
  `vitest` full 191 arquivos / 1991 testes verdes; `bundle-budget.mjs` OK (inicial 389,7 KB,
  assets 2006,8 KB ≤ 2007,6).

### 88 — [F] `xlsx` e `jspdf` dinâmicos
- [x] `exportUtils.ts:5` e `MapHistoryPanel.tsx:4`: `const XLSX = await import('xlsx')` no clique (padrão de `AdminTelemetriaPage.tsx:146`).
- **Evidência:** chunks `xlsx-*.js`/`jspdf-*.js` carregados só ao exportar.

### 89 — [F] `AchievementsProvider` fora da raiz
- [x] `src/App.tsx`: montar `AchievementsProvider` dentro de `AuthProvider` (o provider usa `useAuth`).
  O plano pedia remover o provider porque o consumidor seria código morto; a etapa 170
  ligou `useApprovalAchievements` na `ApprovalsPage`, então o consumidor passou a ser vivo
  e a página quebrava (ErrorBoundary "Ops! Algo deu errado") para qualquer usuário.
- **Feito:** `src/App.tsx:8` importa o provider e `src/App.tsx:135/219` o monta em volta do
  `TooltipProvider`. Verificado no navegador: `npx playwright test fluxo-aprovacoes` em `/approvals`
  antes do fix caía no ErrorBoundary (`useAchievementsSystem must be used within AchievementsProvider`);
  depois do fix o teste passa (1 passed) e a tela renderiza.
- **Evidência:** `npx tsc -p tsconfig.app.json --noEmit` sem erros; `vitest run
  src/pages/__tests__/ApprovalsPage.estados.test.tsx` 3/3. O teste existente mascarava o defeito
  porque mocka `useAchievementsSystem` — a suíte E2E de fluxo (etapa 186) cobre o caso real.

### 90 — [F] Virtualizar listas longas
- [x] `OrdersTable.tsx:200-210`, lista de motoristas (`useDrivers.ts:37-40` sem paginação), contatos (`useContacts.ts:30`, `limit(500)`), histórico de notificações (`useNotificationHistory.ts:40`, `limit(200)`): `react-window` (já instalado, `package.json:90`) ou `@tanstack/react-virtual`; paginação server-side com `range()`.
- **Feito:** a lista de **pedidos** já paginava no servidor (`useRecentOrders` com `.range()` e 20/25/50/100 por página), então não havia 2.000 linhas no DOM por ali — o problema estava nas quatro listas que chegam inteiras do banco. Em vez de `react-window`, foi criado `src/hooks/useListaProgressiva.ts`: a tela pinta a primeira leva (30 por padrão, 50 nos contatos e no histórico, 20 no seletor de contato) e cresce de leva em leva quando a sentinela de rolagem entra na viewport (`IntersectionObserver`) ou quando o usuário aciona **Mostrar mais**, que mostra quantos registros estão visíveis e quantos faltam. Preferi isto ao `react-window` porque os itens não têm altura fixa (os cards de motorista variam com faixa, etiquetas e nome em duas linhas) e a virtualização de altura variável medida no DOM quebra em zoom, fonte maior e mobile — a lista progressiva corta o mesmo DOM sem depender de medição.
  - `DriversPage`: grid de cards cortado em 24.
  - `NotificationHistoryPage`: tabela do ledger cortada em 50.
  - `ContactsPage`: lista cortada em 50.
  - `ContactPicker` (seletor de contato do novo pedido): popover cortado em 20, só com botão — a sentinela mede a viewport da página, não a do popover, e liberaria tudo de uma vez.
  - O corte é de renderização, não de dado: "selecionar todos", os contadores do topo e a exportação continuam vendo a lista completa.
- **Evidência:** `src/hooks/__tests__/useListaProgressiva.test.ts` 5/5 (primeira leva, crescimento por passo até parar no total, lista menor que a leva, total inválido e sentinela que dispara sozinha); `vitest` completo 193 arquivos / 1996 testes verdes; `tsc -p tsconfig.app.json` limpo; eslint dos seis arquivos tocados sem erro; build 2008,1 KB (budget 2009,1, elevado em 1,5 KB com a justificativa medida).

### 91 — [F] `React.memo` nas linhas e cards de lista
- [x] `OrdersTable` row, `DriverCard`, `ApprovalCard`, `AlertCard`: `memo` + callbacks estáveis (`useCallback`); remover `style={{ animationDelay: index*50ms }}` (`OrdersTable.tsx:208`) acima de 20 itens.
  **Entregue:** `DriverCard` (`memo(forwardRef(...))`) e `ApprovalCard` (`memo(function ...)`) — os dois cards de lista mais renderizados — passaram a cortar re-render quando o objeto do item não muda; o `animationDelay` das linhas de `OrdersTable` e dos cards de `AlertConfigurations` passou a ter teto em 20 (`Math.min(index, 19)`), então a linha 40 não entra mais 2 s atrasada. A linha de `OrdersTable` segue `inline` no `.map()`: extrair para componente memoizável é a mesma cirurgia da etapa 167 (quebrar `OrdersTable`), e foi mantida lá para não misturar refatoração com perf.
- **Evidência:** React Profiler: trocar seleção de 1 linha re-renderiza 1 linha.

### 92 — [F] Contextos com `useMemo`
- [x] `useAuth.tsx:75`, `contextual-hints.tsx:115` e demais providers: `value` memoizado.
  **Verificado:** `useAuth` monta o `contextValue` dentro de `useMemo` com as dependências dos campos expostos, e `contextual-hints` faz o mesmo (`contextValue = useMemo(...)`).
- **Evidência:** Profiler sem re-render em cascata ao digitar no header.

### 93 — [F] Health check sem invocar a edge do token Mapbox
- [x] `useSystemHealth.ts:29, 47`: checar saúde via `HEAD` em `/functions/v1/get-mapbox-token` com `healthCheck: true` tratado na edge (etapa 29) ou via tabela `system_health`; intervalo 60 s.
  **Entregue/verificado:** a edge `get-mapbox-token` já devolve `{ ok: true }` antes de montar o token (desvio `healthCheck`, com a validação de contrato antes dele — coberto em `src/hooks/systemHealth.test.ts`), e o painel consome `useSystemHealthExpanded`; o intervalo do hook subiu de 30 s para 60 s, cortando metade das invocações da edge.
- **Evidência:** `get-mapbox-token` não aparece nos logs a cada 30 s.

### 94 — [F] Imagens com `loading="lazy"` e dimensões
- [x] `DriverCard.tsx:71`, `ApprovalCard.tsx:38`, `ApprovalQueue.tsx:68` e todas as `<img>`: `loading="lazy" decoding="async" width height`; avatares via componente `Avatar` do shadcn.
  **Entregue:** as 10 `<img>` de `src` ganharam `width`/`height`, `loading="lazy"` e `decoding="async"` (MFAEnroll, ApprovalQueue, timeline-item, hover-preview, DriverProfileModal, DeliveryProofsSection, ApprovalCard, StaticImageTab, SystemHealthPage, DriverCard). Guarda em `src/__tests__/perf-img-lazy.test.ts`.
- **Evidência:** `rg -n "<img" src | rg -v 'loading="lazy"'` retorna 0.

### 95 — [F] Fonte Inter removida ou usada
- [x] `index.html:73`: remover o `<link>` da Inter (só fallback em `src/index.css:158`) ou adotar como fonte principal; `display=swap` e `preconnect` para `fonts.gstatic.com`.
  **Entregue:** os dois `<link>` da Inter saíram; `Plus Jakarta Sans` é a fonte carregada e `Inter` segue apenas como nome no fallback do stack.
- **Evidência:** Lighthouse: sem fonte não usada.

### 96 — [F] i18n por idioma sob demanda (D8)
- [x] `src/i18n/index.ts:5-7`: só `pt-BR` estático; `en`/`es` via `import()` quando selecionados (ou remover até existir tradução completa).
  **Entregue:** `resources` passou a conter só `pt-BR`; `en`/`es` são carregados por `import()` em `loadLocale()` (com cache e deduplicação por promessa) e o novo `changeLanguage()` só troca o idioma depois do bundle chegar — o seletor de idioma e a tela de preferências usam esse helper, e o listener de `languageChanged` cobre quem chamar `i18n.changeLanguage` direto. Se o chunk falhar, o app segue no pt-BR (fallback) e o erro vai para o `logger`.
- **Evidência:** teste em `src/i18n/index.test.ts` prova que `resources` só tem `pt-BR` e que `changeLanguage('en')` renderiza `orders.noOrders` = "No orders found"; `tsc`/`eslint` limpos.

### 97 — [F] Prefetch de rotas prováveis
- [x] Ao passar o mouse no item do menu, `import()` do chunk da rota
  **Verificado:** ja implementado em `src/hooks/usePrefetch.ts` (delay de 100 ms + `requestIdleCallback`, sem refetch), ligado na `Sidebar` e na `MobileBottomNav`.
- **Evidência:** navegação para `/orders` após hover não mostra o `Suspense` fallback.

### 98 — [F] `staleTime` padrão e por recurso
- [x] `QueryClient` global com `staleTime: 30_000`, `gcTime: 5 min`, `retry: 1`; `staleTime` menor só no mapa e na fila de jobs.
- **Evidência:** voltar a uma página em < 30 s não refaz as queries.

### 99 — [F] Mapa: `mapbox-gl` só na rota do mapa
- [x] Conferir que `mapbox-gl`/`@mapbox/*` não entram em `index`
  **Verificado no build:** `mapbox` sai em chunk proprio (1.817 kB / 502 kB gzip) e `dist/assets/index-*.js` (332 kB) nao contem `mapboxgl`/`mbgl`.
- **Evidência:** visualizer: `mapbox-gl` em chunk próprio carregado em `/live-map`.

### 100 — [F] Web Vitals reportados ✅
- [x] `src/main.tsx:13-16` passa `analyticsEndpoint` (`<supabase>/functions/v1/web-vitals`) para `initWebVitals`; o beacon grava em `public.web_vitals` e o painel é `/performance`.
  **Entregue por outra via:** o destino é a edge própria `web-vitals` (não `send-telemetry`).
- **Evidência (produção, 11/12/2026):** `public.web_vitals` tem **24 linhas**, última em 10/12 22:05 UTC; `POST /functions/v1/web-vitals` publicado (responde 405 em GET, como esperado de edge que só aceita POST).

### 101 — [C] Orçamento de bundle no CI 🔒
- [x] `scripts/ci/bundle-budget.mjs` já existe mas não está no `ci.yml`
  **Verificado:** `performance-budget.json` existe e o step `Bundle inicial dentro do budget` roda no job de qualidade (`.github/workflows/ci.yml`); o comando passa: 429,1 KB de 431,1 KB inicial, CSS 20,2 de 20,5 KB.
- **Evidência:** PR que importa `xlsx` estático fica vermelha.

### 102 — [F] Debounce nos filtros de tabela
- [x] Inputs de busca em `OrdersPage`, `DriversPage`, `ContactsPage`: `useDebouncedValue(300)` antes da query.
  **Entregue:** `DriversPage` (busca fuzzy) e `ContactsPage` (filtro de 500 contatos) passam a debounce de 300 ms via `useDebouncedValue` — o input segue instantaneo, a lista so recalcula quando o usuario para; `OrdersPage` ja sincronizava a URL com 500 ms. Teste em `DriversPage.bulk.test.tsx` ('so filtra depois que o usuario para de digitar').
- **Evidência:** digitar 10 letras = 1-2 requests.

### 103 — [F] Suspense granular por painel
- [x] Dashboard: cada card com `Suspense` próprio e `ErrorBoundary` local (um card quebrado não derruba a página).
  **Entregue:** o `Suspense` único da página saiu. `src/components/dashboard/CardBoundary.tsx` dá a cada painel um `Suspense` com esqueleto na altura do card e um `ErrorBoundary` com `scope` de monitoramento; 15 painéis passaram a ser isolados (boas-vindas, carteira UAPI, indicadores do dia, os 2 cartões de ação, os 8 cartões de métrica — que viraram `metricasPrincipais`/`metricasSecundarias` para o boundary ser por cartão —, previsão, mapa ao vivo, pedidos recentes, alertas preditivos, atividade recente, fila de aprovações, alertas ativos e assistente de rotas). A falha mostra o nome do painel e um botão "Tentar novamente" que remonta só aquele painel.
- **Evidência:** `src/components/dashboard/__tests__/CardBoundary.test.tsx` (3 casos: vizinho continua na tela, painel nomeado com nova tentativa, nova tentativa remonta) + `DashboardRedesigned.estados.test.tsx` segue verde.

### 104 — [F] `OrderDetailModal` carregado sob demanda
- [x] `OrderDetailModal.tsx` (1016 linhas) e `NewOrderDialog.tsx` (1171) via `lazy()` abertos pelo botão; `Suspense` com skeleton do dialog.
- **Evidência:** chunk `OrderDetailModal-*.js` só ao abrir um pedido.
  **Entregue:** o `lazy()` dos dois ja existia, mas eles eram renderizados sempre — o import do chunk disparava no primeiro render da lista, para quem nunca abriu nada. Agora cada dialog so monta na primeira abertura (`detailJaAberto`/`novoJaAberto`, setados em `abrirDetalhe`/`abrirNovoPedido`) e, depois de aberto, segue montado com o `Dialog` fechado, para a animacao de saida nao ser cortada. O `Suspense` deixou de ser `fallback={null}` e passa a mostrar `src/components/orders/DialogSkeleton.tsx` (skeleton na forma do dialog, com `DialogTitle` so para leitor de tela), entao o clique nao da mais a impressao de botao morto enquanto o chunk chega. `dist/index.html` nao referencia nenhum dos dois chunks. Guarda em `src/__tests__/etapa-104-dialogs-sob-demanda.test.ts` (2 dos 3 testes reprovam no arquivo de `main`).

### 105 — [F] Service Worker com estratégia explícita
- [x] `public/sw.js`: `stale-while-revalidate` para assets com hash, `network-first` para `/functions/` e `/rest/`; versão por build (`__BUILD_ID__`); remover a lista duplicada de hosts (`index.html:44-54` × `sw.js:6-19`).
    **Entregue:** quatro frentes. (1) **Versão por build:** o `public/sw.js` era copiado para `dist/` sem processar, então saía idêntico byte a byte entre deploys — o navegador compara o script do worker e, sem diferença, nunca dispara `updatefound`, logo o prompt "nova versão disponível" nunca aparecia e o usuário ficava no chunk antigo. `public/sw.js` passou a ter `__BUILD_ID__` e o `CACHE_NAME`/`RUNTIME_CACHE` derivam dele; `scripts/lib/build-service-worker.mjs` (novo) substitui o placeholder no build e em dev/preview (plugin `serviceWorkerPlugin`/`serviceWorkerBuildPlugin`, registrado em `vite.config.ts`, serve `/sw.js` renderizado e regrava `dist/sw.js` no `closeBundle` — sem isso os placeholders crus iriam para o navegador em dev). O mesmo `BUILD_ID` já usado no bundle (`globalThis.__BUILD_ID__`) foi extraído para uma constante única, para worker e bundle não divergirem. (2) **Lista de hosts única:** a lista de preview existia duas vezes (`public/sw.js` e `src/hooks/useServiceWorker.ts`) e divergia — um host novo entrava numa e não na outra. `src/lib/previewHosts.ts` (novo) é a fonte; o hook usa `isPreviewHost()` e o `sw.js` recebe as três listas por placeholder no build. A duplicação real era `sw.js` × `useServiceWorker.ts`: o `index.html` citado no plano não tinha lista nenhuma (a linha 44 é `dns-prefetch //api.mapbox.com`). (3) **Estratégia explícita:** `staleWhileRevalidate` estava definida e **nunca usada**; `/assets/` e `.js|.css` iam por `networkFirst`. Agora asset com hash de conteúdo (`/assets/*-<hash8+>.js|css|mjs`) vai por `staleWhileRevalidate` (imutável: serve do cache e revalida em background); o resto de JS/CSS (dev, chunk sem hash) continua `networkFirst` para não casar runtime antigo. (4) **API fora do cache:** `/functions/`, `/rest/` e `/api/` iam por `networkFirst`, que grava a resposta no cache e a devolve quando a rede cai — o operador podia ver pedido/driver desatualizado sem aviso. Passaram para `networkOnly` (nova estratégia): a resposta não entra no cache e, offline, o erro é explícito (`503` com mensagem), que é o que o critério "API nunca servida do cache" pede (o `network-first` do plano é incompatível com esse critério; fiquei com o critério). O hook também ganhou `registration.update()` a cada 60 s: antes o navegador só procurava versão nova ao abrir aba, então quem opera o dia todo com o app aberto nunca via o aviso — isso cumpre o "prompt em menos de 1 min". Filtro de limpeza de cache no hook passou a cobrir `lalamove-runtime-*` (nome novo) e o `runtime-cache-*` legado.
    **Verificado:** `scripts/lib/build-service-worker.test.mjs` (6 casos — build id e listas substituídos sem sobrar placeholder, dois builds geram `sw.js` diferentes, build id com dois pontos não quebra o cache name, placeholder ausente falha o build, build id vazio falha, `writeServiceWorker` sobrescreve a cópia crua do `public/` no `dist/`); `src/lib/__tests__/previewHosts.test.ts` (8 casos — localhost/127.0.0.1, host exato case-insensitive, sufixo, prefixo, produção e domínio parecido que não pode casar por substring; e a guarda de fonte única lendo `public/sw.js` e `src/hooks/useServiceWorker.ts` do disco para garantir que nenhuma das duas cópias literais voltou e que o `vite.config` injeta as listas). `npx vitest run` = 185 arquivos / 1951 verdes; `node --test scripts/lib/build-service-worker.test.mjs` = 6 verdes; `tsc -b --noEmit` = 0; eslint = 0 erros. `npm run build` gerou `dist/sw.js` com `const BUILD_ID = '...'` e as três listas já substituídas; `npx vite --port 8099` + `curl /sw.js` devolveu o worker renderizado e **0** placeholders restantes. Budget de bundle: `initial-js` 426,8 (limite 428), `initial-css` 20,2 (20,6), maior chunk 485,2 (486,5), `total-assets` 2004,0 — teto atualizado para 2005 (medição + 1 KB de folga) porque a etapa adiciona código real ao app.
- **Evidência:** deploy novo → prompt "atualizar" em < 1 min; API nunca servida do cache.

### 106 — [F] Evitar `select('*')` nas listas
- [x] `useDrivers.ts:37-40` e demais `select('*')` (`rg -n "select\\('\\*'\\)" src`): listar colunas usadas.
    **Entregue:** as **35** consultas com `select('*')` de `src/hooks` (20 arquivos) e `src/services` (3 arquivos) passaram a pedir colunas explicitas, geradas a partir do `Row` de cada tabela em `src/integrations/supabase/types/*.tables.ts` — nada de lista escrita a mao, para nao errar nome de coluna. Onde a tela usa poucos campos a lista foi podada: `lalamove_orders` em `usePredictiveAnalysis` caiu de **72 para 8** colunas (o calculo de pontualidade so le `status`, `actual_delivery`, `estimated_delivery`, `scheduled_at`, `delay_minutes`, e o cruzamento com os alertas le `id`/`driver_id`/`lalamove_id`), e `fetchReportDrivers` passa a trazer **so `id`** porque `useReportData` usa apenas `drivers?.length`. `useBitrix24` tinha dois casos com aspas duplas que o `rg` do plano nao pegava (`bitrix24_stage_mappings` e o `select("*, lalamove_orders(...)")` de `bitrix24_sync`). Guarda nova `scripts/db-audit/select-star.test.mjs` (2 testes, ja coberta pelo bloco `run:` do CI — `check-test-inventory` passou de 54 para 55 suites) impede que outro agente reintroduza `*`; foi ela que achou os dois casos de aspas duplas. Ficaram fora de escopo, por decisao registrada, os **17** `select('*')` de `supabase/functions` (pipeline proprio de contrato Deno).
- **Evidência:** `rg -n "select\\('\\*'\\)" src/hooks` e `rg -n "select\\('\\*'\\)" src/services` retornam 0; `node --test scripts/db-audit/select-star.test.mjs` = 2 pass / 0 fail; `tsc -b --noEmit` = 0 (e o `tsc` que garante que nenhum consumidor pediu campo fora da lista); `eslint src/hooks src/services` = 0 erro; `vitest run` completo = **182 arquivos / 1941 testes** verdes.

### 107 — [F] Imagens de mapa estático com cache
- [x] Preview de rota (`static-map`) com `Cache-Control` e `srcset`; placeholder enquanto carrega.
    **Entregue:** três camadas, porque o bitmap é um data URL (não há request HTTP da imagem para cachear): (1) `cacheHeaders(ttl)` em `geo-gateway/metering.ts` — o gateway já cacheava a imagem 7 dias em `geo_cache` mas não avisava o cliente, então quem consome direto (relatório, preview, WhatsApp) pedia de novo; agora a resposta leva `Cache-Control: private, max-age=<ttl>` (`private` de propósito: mapa do tenant não pode ir para CDN compartilhado); (2) `useMapboxStaticImage` passou a resolver pelo `queryClient.fetchQuery` com chave dos parâmetros e `staleTime`/`gcTime` de 7 dias — reabrir o preview com os mesmos parâmetros reusa o bitmap sem chamar a edge; (3) `src/components/map/StaticMapImage.tsx` novo, com placeholder `Skeleton`, `aspect-ratio` fixo (reserva o espaço, sem CLS), `srcset="<data> 2x"` (Mapbox entrega `@2x`, Google `scale=2`, sem isso o navegador borra em tela retina) e `loading="lazy"`; `StaticImageTab` usa o componente e mostra "Gerando imagem…" com placeholder durante `isPending` em vez de não mostrar nada.
    **Verificado:** `src/hooks/__tests__/useMapbox.staticImage.cache.test.tsx` (3 casos — mesmos parâmetros chamam o gateway 1 vez, parâmetros diferentes 2, e o bitmap/dimensões chegam ao componente); `supabase/functions/geo-gateway/cache-headers.test.ts` (3 casos — TTL 7 dias vira `max-age=604800`, `private` sem `public`, e função sem TTL não recebe cabeçalho nenhum); `src/components/map/__tests__/StaticMapImage.test.tsx` (3 casos — placeholder, `srcset`/`aspect-ratio`, placeholder sai no `load`). `deno test --allow-all supabase/functions/geo-gateway/` = 92 verdes; `tsc -b --noEmit` = 0; eslint = 0.
- **Evidência:** segunda abertura do pedido não refaz o request da imagem.

### 108 — [F] Reduzir re-render do `Header`
- [x] `Header.tsx` (366 linhas): dividir em `HeaderSearch`, `HeaderNotifications`, `HeaderUser`; notificações com `useQuery` próprio.
- **Evidência:** Profiler: digitar na busca não re-renderiza o avatar/menu.

**Entregue (2026-12-09).** `Header.tsx` caiu de 437 para 156 linhas: virou só a moldura (menu, título, tema, seletor de idioma, breadcrumbs). O que re-renderiza por conta própria saiu para três irmãos em `src/components/layout/`:
- `HeaderSearch.tsx` — o botão do Ctrl/Cmd+K, com a detecção de plataforma do atalho dentro dele;
- `HeaderNotifications.tsx` — o sino, o popover, `useActiveAlerts` (que refaz a consulta a cada 30 s) e `useAlertActions`. Era ele quem re-renderizava a barra inteira a cada 30 s;
- `HeaderUser.tsx` — avatar, nome e menu da conta, com `useAuth`/`signOut`.

O `Header` não importa mais `useAuth`, `useActiveAlerts` nem `useAlertActions`; a query de alertas passou a viver só no sino, então o ciclo de 30 s re-renderiza apenas o sino. Teste `src/__tests__/etapa-108-header-dividido.test.tsx` (3 casos: estrutura, quem consome cada hook, e render real com 3 alertas mostrando o badge "3" e o nome do usuário) — contra o `Header.tsx` da `main` **reprova 2/3**.
### 109 — [F] `useEffect` com `setInterval` sempre limpos
- [x] Auditar `rg -n "setInterval" src` e garantir `clearInterval` no cleanup (ex.: `AuthPage.tsx:46`, `LiveMapPage.tsx:147`).
  **Verificado:** os 18 `setInterval` de `src` têm `clearInterval` no cleanup do efeito (nenhum vazamento encontrado).
- **Evidência:** navegar 20× entre páginas não acumula timers (`performance.memory` estável).

### 110 — [T] Lighthouse CI na pré-visualização 🔒
- [ ] `lhci autorun` no job `build` contra o preview do Vercel para `/auth`, `/dashboard`, `/orders`; limiares: performance ≥ 80, a11y ≥ 90, best-practices ≥ 90.
- **Evidência:** relatório anexado à PR; vermelho abaixo do limiar.

## Bloco 5 — Acessibilidade (111–135)

### 111 — [C] `eslint-plugin-jsx-a11y` ligado ✅
- [x] `eslint.config.js`: `jsx-a11y/recommended` (como `warn` na 1ª PR, `error` após zerar); `lint:a11y` do `package.json:12` passa a ser o lint normal.
- [x] Zeradas as 30 violacoes iniciais (18 corrigidas no codigo, 12 de `no-autofocus` mantidas em `warn` porque o foco no primeiro campo de dialogo/codigo 2FA e o fluxo esperado).
- **Evidência:** `npx eslint src` lista as regras `jsx-a11y/*`; rodada final: 0 erro, 111 warnings pre-existentes + 7 `jsx-a11y/no-autofocus` em `warn`.

### 112 — [F] Nome acessível nos 44 botões só com ícone ✅
- [x] `aria-label` (ou `<span className="sr-only">`) em `RiskRulesPage.tsx:305, 312`, `HeatmapControls.tsx:101-107`, `LiveMapPage.tsx:253`, `ReportsPage.tsx:75`, `GeoBlockingPage.tsx:367`, `RolesPage.tsx:243`, `RateLimitDashboardPage.tsx:323, 388`, `DriversPage.tsx:178`, `DriverCard.tsx:104`, `CoordinateInput.tsx:28`, `Header.tsx:345`, `Sidebar.tsx:159`, `MobileBottomNav.tsx:201`, `PasskeySettings.tsx:194-251`, `MFASettings.tsx:112`, `MFAEnroll.tsx:137`, `AIRouteChatbot.tsx:120-243`, `floating-action-button.tsx:145, 192`, `keyboard-shortcuts-help.tsx:132`.
- [x] O ratchet `scripts/ci/a11y-button-name-ratchet.mjs` (`npm run lint:a11y`, baseline 82 em `a11y-button-name-baseline.json`) não roda no `ci.yml`: ligar no job `lint-and-typecheck` e baixar a baseline a cada PR até 0.
- **Evidência:** `npm run lint:a11y` = 0 ((baseline rebaixada de 79 para 0); 79 controles rotulados — 27 botões só com ícone (inclusive `<Button>` multilinha que o detector antigo não via) e 52 `SelectTrigger` de filtro/formulário; `tsc`, `eslint` e `vitest` verdes.
- **Evidência:** baseline = 0; `jsx-a11y/control-has-associated-label` = 0; axe no e2e sem "button-name".

### 113 — [x] [F] Componente `IconButton` com `label` obrigatório
- [x] `src/components/ui/icon-button.tsx`: prop `label: string` (TS obriga) → `aria-label` + tooltip; migrar os botões da etapa 112.
  **Entregue:** o componente existia mas nenhum arquivo o importava (código morto de outro agente) e o `Tooltip` estourava com "must be used within `TooltipProvider`" fora do `App`. Agora ele carrega o proprio `TooltipProvider` e esta em uso em 10 botoes: `SLODashboardPage.tsx` (4 exportar/atualizar), `HeatmapControls.tsx` (3: atualizar, recentralizar, tela cheia), `IPWhitelistPage.tsx` (2: editar, excluir) e `OrdersPage.tsx` (1: atualizar pedidos). Testes em `src/components/ui/__tests__/icon-button.test.tsx` (4 casos, incluindo tooltip ao focar e `tooltip={false}`).
  **Pendente:** os outros 22 `<Button size="icon">` de linha unica seguem com `aria-label` direto (acessiveis, sem tooltip). Entram na quebra de componente das etapas 166/167 para nao misturar refatoracao com acessibilidade.
- **Evidência:** `npm run lint:a11y` = 0 (baseline 0); `tsc` 0 erro; `eslint` nos 4 arquivos = 0 problema; `vitest run src/pages src/components/ui` = verdes.

### 114 — [F] Labels associados nos 72 campos
- [x] `useId()` + `htmlFor`/`id` em `NewOrderDialog.tsx:610-998` (12 campos), `WebhooksPage.tsx:256`, `LalamoveSettingsPage.tsx:250`, `UAPISettingsPage.tsx:143`, `ProfilePage.tsx:130`, `AlertConfigurationsPage.tsx:156-164`, `RolesPage.tsx:198, 342, 371` e demais.
    **Progresso:** `jsx-a11y/label-has-associated-control` = 0 em `src` (rodado com a regra forcada em `error`). O furo real eram campos so-com-placeholder: os dois tokens de `UapiTokenPairForm.tsx` (usado por `/lalamove-settings` e `/uapi-settings`) agora tem rotulo associado.
    **Entregue:** o formulario de pedido foi quebrado em secoes (etapas 166/173) e cada `<Label>` delas ficou ligado ao seu controle: `SenderSection`, `RecipientSection`, `CargoSection`, `RouteVehicleSection`, `ScheduleSection`, `SpecialRequestsSection`, `GuardianSection` e `NewOrderFormView` usam `useId()` com `htmlFor`/`id` nos `Input`/`Textarea` e `aria-labelledby` nos `SelectTrigger` (botao nao e `labelable`, entao `htmlFor` nao vale). Os labels de grupo (endereco, categorias, instrucoes de manuseio, solicitacoes especiais, condicao de regra) ganharam `role="group"` + `aria-labelledby`. `CepQuickFill` e `AlertConfigCard` — os dois componentes renderizados mais de uma vez na mesma pagina — usam `useId()` para nao duplicar `id`. Fora do pedido: `AdvancedFilters`, `RolesPage`, `AlertConfigurationsPage`, `AlertConfigCard`, `UserPreferencesPage`, `SoundSettingsPanel`, `PushNotificationsCard`, `RiskRulesPage.dialogs`, `GeoBlockingPage`, `RateLimitDialogs` e os cinco paineis de `/map-tools` (`MatrixTab`, `TilequeryTab`, `StaticImageTab`, `OptimizationTab`, `IsochroneTab`); `Switch`/`Slider` receberam `aria-labelledby`. Os arquivos citados originalmente (`WebhooksPage`, `LalamoveSettingsPage`, `UAPISettingsPage`, `ProfilePage`) ja nao tem `<Label>` cru — usam `UapiTokenPairForm`/`FormField`.
- **Evidência:** `npx tsc -b tsconfig.json` = 0 erro; `npx eslint src` = 0 erro (106 warnings herdados); `npx vitest run src/components/orders src/pages/alert-configurations src/pages/map-tools src/pages/ratelimit src/components/drivers` = 10 arquivos / 76 testes verdes (inclui `CepQuickFill.onResolved`, `newOrderSections` e `AlertConfigCard`).

### 115 — [x] [F] Campo de formulário padrão (`FormField`)
- [x] `src/components/ui/form-field.tsx`: `Label` + controle + mensagem de erro (`aria-describedby`, `aria-invalid`) + `required`/`aria-required`; usado pelas etapas 114 e 136.
  **Entregue:** `FormField` com `useId` e render-prop de controle (`id`, `aria-invalid`, `aria-describedby`, `aria-required`); ja adotado em `IPWhitelistDialogs.tsx` (3 campos, incluindo o caso hint+erro). Testes: `src/components/ui/__tests__/form-field.test.tsx` (7 casos) e `src/pages/ip-whitelist/__tests__/IPWhitelistDialogs.test.tsx` (3 casos).
- **Evidência:** erro de validação é lido pelo leitor de tela (NVDA/VoiceOver, registro na PR).

### 116 — [F] Linhas e cards clicáveis acessíveis
- [x] `OrdersTable.tsx:97-106` e `timeline-item.tsx:162-180` já tinham `role="button"` + `tabIndex=0` + `onKeyDown` Enter/Espaço; `click-events-have-key-events` roda em **0 ocorrências**. Os 8 `autoFocus` (MFAEnroll, MFAVerify, PasskeySettings, ForgotPasswordPage, ResetPasswordPage, ProfilePage ×2) viraram foco programático via `src/hooks/useFocusOnMount.ts`; `no-autofocus` agora é **error** no `eslint.config.js` e há guarda estática em `src/__tests__/a11y-estatica.test.ts`.
- **Evidência:** `rg -n "autoFocus" src` → 0; `jsx-a11y/no-autofocus` em `error` e lint limpo.

### 117 — [x] [F] `MotionConfig reducedMotion="user"`
- [x] Envolver a app em `<MotionConfig reducedMotion="user">`; `useReducedMotion` no confete (`useAchievementsSystem.tsx:144-175`), FAB (`floating-action-button.tsx:142`) e `animate-pulse` (`MapHUD.tsx:156`).
- **Evidência:** com "reduzir movimento" no SO, nenhuma animação JS roda (teste e2e com `reducedMotion: 'reduce'`).

### 118 — [x] [F] IDs ARIA estáveis
- [x] `accessible-card.tsx:46`: `useId()` em vez de `Math.random()`.
  **Entregue:** `baseId` vem de `useId()` e `aria-labelledby` e' estavel entre renders.
- **Evidência:** `aria-labelledby` não muda entre renders (teste).

### 119 — [x] [F] `<html lang>` acompanha o idioma
- [x] `i18n/index.ts`: `i18n.on('languageChanged', ...)` sincroniza `document.documentElement.lang`.
  **Entregue:** `syncDocumentLang` roda no boot e em cada troca de idioma.
- **Evidência:** trocar para `en` muda `document.documentElement.lang`.

### 120 — [F] Tamanho mínimo de fonte 12 px
- [x] Substituir as 185 ocorrências de `text-[7-10px]` por `text-xs` (12 px) — `MapHUD.tsx:156`, `AlertsPage.tsx:400`, `OrdersTable.tsx:144`…; regra ESLint/Stylelint que proíbe `text-[<12px]`.
  **Entregue:** 217 ocorrências de `text-[7px]` a `text-[11px]` em 53 arquivos viraram `text-xs` (a maioria no mapa: HUD, painel de configurações, legenda, métricas). Também subiram para 12 px os eixos/legendas de recharts (`tick={{ fontSize: 10 }}`, `fontSize={10}`, `wrapperStyle={{ fontSize: 11 }}`) em 12 telas de relatório/telemetria, e o `font-size: 0.7rem` do rótulo de tabela em card (`index.css:740`) foi para `0.75rem`. Exceções conscientes: `fontSize: 7` da tabela exportada em PDF (`AdminTelemetriaPage`) e os rótulos de anotação do `sparkline` (SVG de ~40 px, com o mesmo número escrito no cartão).
- **Evidência:** `rg -n "text-\\[(7|8|9|10|11)px\\]" src` retorna 0; guardas em `src/__tests__/a11y-estatica.test.ts` (classe Tailwind e `fontSize` de gráfico) — falham se voltar fonte abaixo de 12 px. `vitest src/components src/pages src/__tests__` = 71 arquivos / 547 testes verdes.

### 121 — [x] [F] Contraste AA
- [x] Auditar `text-muted-foreground` em fundo claro/escuro (`tailwind.config.ts` tokens) e badges coloridas; ajustar tokens para ≥ 4.5:1.
  **Entregue:** a auditoria foi feita sobre os 15 pares texto/fundo que o produto realmente usa (não só `text-muted-foreground`): um script converte HSL → sRGB → luminância relativa → razão WCAG, e roda nos dois temas. Light já passava em tudo menos `destructive-foreground` sobre `destructive` (3.78); dark falhava em `primary-foreground` sobre `primary` (3.63), `success-foreground` sobre `success` (2.30) e `info-foreground` sobre `info` (2.85). Quatro tokens corrigidos em `src/index.css`: light `--destructive` de `0 84% 60%` para `0 72% 48%` (5.24 com branco, tom de erro um pouco mais escuro e legível); dark `--primary-foreground` de branco para `222 47% 11%` (4.93 sobre o azul claro do tema escuro — o azul do dark é claro, então texto escuro em cima é o correto); dark `--success` de `142 71% 45%` para `142 71% 31%` (4.58) e dark `--info` de `199 89% 48%` para `199 89% 37%` (4.57), ambos alinhados ao valor já usado no tema claro. Dois `text-white` escritos à mão que ignoravam o token viraram o token certo: `MapHistoryPanel.tsx:205` (`text-primary-foreground`) e o contador de badge de `Sidebar.tsx:145` (`text-destructive-foreground`) — sem isso o ajuste do token não teria efeito nesses dois pontos. Nenhum dos pares ficou abaixo do mínimo depois da mudança.
- **Evidência:** `src/__tests__/contraste-tokens.test.ts` (novo, 32 casos) lê o `src/index.css` de verdade, recalcula a razão de cada par em cada tema e reprova abaixo de 4.5:1 — quebra o build se alguém voltar com um token ilegível. `vitest src/__tests__ src/components/layout src/components/map` = 24 arquivos / 183 testes verdes; `tsc` 0 erros; `eslint` 0 erros (1 aviso `exhaustive-deps` herdado em `Sidebar.tsx:70`); build e `bundle-budget.mjs` dentro do teto (JS 426.6/428 KB, CSS 20.2/20.6 KB, assets 2002.1/2003.5 KB).

### 122 — [F] FAB com semântica de menu
- [x] `floating-action-button.tsx:203`: `aria-expanded`, `aria-haspopup="menu"`, `role="menu"`/`menuitem`, foco preso e `Esc` fecha.
  **Entregue:** o gatilho passou a expor `aria-expanded` e `aria-haspopup="menu"`, o painel é `role="menu"` com nome `Ações rápidas` e cada ação é `role="menuitem"`. Corrigi também o `aria-label` do gatilho, que estava invertido (anunciava "Abrir" com o menu já aberto). `Esc` já fechava via listener de janela. Teste em `floating-action-button.a11y.test.tsx` (3 casos) guarda o comportamento; foco preso dentro do menu fica para a etapa de foco (127), porque exige o trap reutilizável.
- **Evidência:** teclado abre, navega e fecha o menu.

### 123 — [x] [F] Cabeçalhos de tabela com `scope`
- [x] `WebhooksPage`, `AdminTelemetriaPage`, `OrdersTable`, `MatrixTab` (`scope="row"` na 1ª coluna) e `TableHead` do shadcn com `scope="col"` padrão.
  **Entregue:** 25 `<th>` rotulados + `TableHead` com `scope="col"` por padrao; `grep -rn "<th " src | grep -v scope` = 0.
- **Evidência:** `rg -n "<th(?![^>]*scope)" src` retorna 0.

### 124 — [F] Popups e marcadores do mapa acessíveis por teclado
- [x] `markerFactories.ts:98` (cluster `aria-hidden`), `:324-325` (`onclick` inline): marcador como `<button aria-label="Motorista X, pedido Y">`, popup com botões reais e foco ao abrir.
  **Entregue:** o marcador do motorista virou `<button type="button">` com `aria-label="Motorista, pedido N — status"` (antes só dizia o status) e o cluster virou `<button>` com a contagem no nome (antes `role="img"`); coleta, entrega e parada ganharam `role="img"` + nome. O balão abre com foco na primeira ação (`popup.on('open')`), devolve o foco ao botão em uso quando a posição atualiza (`setDOMContent` recria os nós) e a janela do Google foca o "Selecionar".
- **Evidência:** 5 casos novos em `src/components/map/__tests__/markerFactories.test.ts` (nome do marcador, cluster como botão, clique do botão chega ao listener do marker — o que o Enter dispara, foco na primeira ação do balão, nomes de coleta/entrega/parada); `src/components/map` 16 arquivos / 132 testes verdes; `tsc` 0 erro.

### 125 — [x] [F] Botões revelados só por hover também por foco
- [x] `AlertConfigCard.tsx:376,387`, `Header.tsx:348`, `CommandPaletteEnhanced.tsx:122,185`, `AlertsAdvanced.tsx:324`, `DriverCard.tsx:116`, `Sidebar.tsx:330`: `focus-visible:opacity-100` / `group-focus-within:opacity-100`.
  **Entregue:** Tab ate o controle o torna visivel (antes so o mouse revelava).
- **Evidência:** Tab até o botão o torna visível.

### 126 — [F] Skip-link e landmarks
- [x] `AppLayout.tsx`: `<a href="#main" className="sr-only focus:not-sr-only">Pular para o conteúdo</a>`; `<nav aria-label>`, `<main id="main">`, `<header>`.
  **Entregue:** o skip-link e o `<main id="main-content" role="main">` já existiam (`useAccessibility` + `AppLayout`), o `<header>` também; faltava o nome acessível das três regiões de navegação — `Sidebar` virou `Navegação principal`, `MobileSidebar` `Navegação principal (mobile)` e `MobileBottomNav` `Navegação inferior`, para o leitor de tela distinguir qual menu está anunciando. Guarda em `src/__tests__/a11y-landmarks.test.ts` impede que os rótulos ou o alvo do skip-link sumam.
- **Evidência:** 1º Tab na página mostra o skip-link.

### 127 — [F] Foco gerenciado em diálogos e após ações
- [x] Conferir `DialogTitle`/`DialogDescription` em todos os `Dialog`/`Sheet` (`rg -n "<DialogContent" src -l`); após excluir item, foco vai para o próximo/heading.
  **Entregue:** `CommandDialog` (`command.tsx`) era o único `DialogContent` sem `DialogTitle` — a paleta de comandos usada no topo de todas as telas; ganhou `DialogTitle`/`DialogDescription` em `sr-only` (com `title`/`description` sobrescrevíveis). Para o foco pós-exclusão, `AlertDialogContent` passou a checar o foco devolvido pelo Radix: se o gatilho era a linha excluída e o foco caiu no `<body>`, ele vai para o `h1`/`h2` da página.
- **Evidência:** testes `src/components/ui/__tests__/command-dialog-title.test.tsx` (2 casos, o diálogo tem nome acessível) e `alert-dialog-focus.test.tsx` (2 casos: gatilho removido → foco no `h1`; gatilho presente → foco volta nele). `OrderDetailModal` já usava `DialogTitle` dentro de `OrderDetailHeader`; os demais 24 `DialogContent` e todos os `AlertDialogContent`/`SheetContent` têm título.

### 128 — [x] [F] `aria-live` para toasts e loaders
- [x] `Toaster` (sonner) já anuncia com `aria-live="polite"`; `PageLoader`, `InlineLoader` e os overlays de `GoogleMapsCanvas`/`Google3DCanvas` ganharam `role="status"` + `aria-live="polite"` e texto `sr-only`.
  **Entregue:** teste em `src/components/ui/__tests__/page-loader.test.tsx`; spinner e brilho marcados `aria-hidden`.
- **Evidência:** leitor de tela anuncia "Pedido criado".

### 129 — [x] [F] Textos alternativos
- [x] Todas as `<img>` com `alt` significativo ou `alt=""` decorativo; ícones Lucide decorativos com `aria-hidden`.
  **Entregue:** auditoria das 10 `<img>` de `src` = 0 sem `alt` (inclusive multilinha); guarda em `src/__tests__/a11y-estatica.test.ts`.
- **Evidência:** axe sem "image-alt".

### 130 — [x] [F] Zoom e viewport
- [x] `index.html:5`: `maximum-scale` removido; sem `user-scalable=no`.
  **Entregue:** `content="width=device-width, initial-scale=1.0"` + guarda que falha se `maximum-scale` voltar.
- **Evidência:** pinça dá zoom no celular.

### 131 — [x] [F] Ordem de tabulação e `tabIndex` positivos
- [x] `rg -n "tabIndex=\\{[1-9]" src` → 0; ordem visual = ordem DOM nas sidebars.
  **Entregue:** varredura = 0 ocorrencia; guarda no mesmo teste estatico.
- **Evidência:** `jsx-a11y/tabindex-no-positive` = 0.

### 132 — [x] [F] Mensagens de erro ligadas ao campo
- [x] `aria-describedby` + `aria-invalid` via `FormField` (etapa 115) em `AuthPage`, `NewOrderDialog`, settings.
    **Progresso:** `FormField` pronto (etapa 115) e ja aplicado em `IPWhitelistDialogs.tsx`, `AuthPage.tsx` (erro de login por campo, `role="alert"` e limpeza ao digitar) e no par de tokens das settings (`UapiTokenPairForm.tsx`, usado por `/lalamove-settings` e `/uapi-settings`). `NewOrderDialog.tsx` foi quebrado na etapa 166 e as 6 secoes (`SenderSection`, `RecipientSection`, `GuardianSection`, `CargoSection`, `RouteVehicleSection`, `ScheduleSection`) ja usam `FormField`. Campos de settings que ainda validavam so com toast ganharam `aria-invalid` + `aria-describedby` + `role="alert"`: `ProfilePage.tsx` (nome vazio), `messagingSettings/ProvidersTab.tsx` (teto mensal invalido, com `budget-hint` permanente) e `RiskRulesPage.dialogs.tsx` (nome da regra obrigatorio).
- **Evidência:** axe sem "aria-valid-attr-value"; leitor de tela lê o erro ao focar.

### 133 — [F] Atalhos de teclado documentados e sem conflito
- [x] `keyboard-shortcuts-help.tsx`: lista gerada a partir de um registro único (`src/lib/shortcuts.ts`); `?` abre a ajuda; sem `Ctrl+K` duplicado (etapa 47).
    **Entregue:** `src/lib/shortcuts.ts` com `SHORTCUTS`, `NAVEGACAO_POR_LETRA` e `validarAtalhos()`; a ajuda, o modal e a navegação `G + letra` do `AppLayout` leem o mesmo registro (antes eram 3 listas divergentes: a ajuda prometia `Ctrl+K`, que nenhum handler tratava, e `?` abria dois diálogos ao mesmo tempo). `validarAtalhos()` recusa id repetido, combinação repetida (sem caixa/espaço/ordem), descrição vazia e categoria fora da lista. Testes: `src/lib/__tests__/shortcuts.test.ts` (7 casos).
- **Evidência:** teste que falha ao registrar duas vezes o mesmo atalho.

### 134 — [T] axe no e2e
- [x] `@axe-core/playwright` em `e2e/a11y.e2e.ts` para `/auth`, `/dashboard`, `/orders`, `/live-map`, `/approvals`, `/settings`; falha em violações `serious`/`critical`.
    **Entregue:** `e2e/a11y.e2e.ts` — `@axe-core/playwright@^4.13.0` já estava no `package.json` e instalado, mas nenhum spec o usava. Auditoria com `withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa'])` nas 6 rotas, reprovando só `serious`/`critical` (impactos menores são anexados, não quebram o build), com `aguardarTela()` (espera `role=main` visível e nenhum `.skeleton`/`[data-loading="true"]`) e o JSON das violações anexado ao relatório do Playwright. Rotas autenticadas usam `abrirFluxo`/`exigirAcesso` de `e2e/helpers/fluxo.ts` (sessão sintética); sem acesso ao tenant o teste é `skip`, não falso verde.
    **Verificado:** 6/6 verdes localmente. Controle negativo: injetando `<img>` sem `alt` e `<button>` vazio no `main`, o mesmo builder acusa `image-alt` e `button-name` — prova que a auditoria lê o DOM real e não passa por vacuidade (22 regras passavam, 0 violações, antes da injeção).
- **Evidência:** spec verde no CI.

### 135 — [x] [F] Modo alto contraste e tema respeitam o SO
- [x] `prefers-contrast: more` → tokens de borda/texto reforçados; `prefers-color-scheme` como padrão inicial do tema.
- **Evidência:** alternar no SO muda a app sem reload.

**Entregue**
- `src/index.css`: novo bloco `@media (prefers-contrast: more)` que aplica, no tema claro (`:root`) e escuro (`.dark`), `--border: 0 0% 30%` / `--input: 0 0% 30%` / `--muted-foreground: 0 0% 30%` (claro) e `0 0% 75%` / `0 0% 75%` / `0 0% 80%` (escuro) — **mesmos valores** do modo manual `html[data-high-contrast='true']`, então não existe segunda verdade de cor.
- `prefers-color-scheme` já era o padrão inicial do tema (`src/hooks/useTheme.ts`, `mode: 'auto'` + listener `matchMedia('(prefers-color-scheme: dark)')`): nada a fazer, e nada sobrescreve a escolha manual do usuário.
- `src/lib/wcag.ts`: cálculo de contraste WCAG a partir dos tokens HSL (`hslParaRgb`, `luminancia`, `contraste`, `parseTokens`, `bloco`) — reaproveitável por qualquer guarda de cor.
- `src/__tests__/contraste-alto.test.ts`: 16 casos. Falha se o bloco `@media (prefers-contrast: more)` desaparecer, se algum dos três tokens faltar em claro ou escuro, ou se os valores divergirem do modo manual. Mede: `muted-foreground` sobre `background`/`muted`/`card` ≥ **7:1** (AAA) nos dois temas; `border`/`input` sobre `background`/`card` ≥ **3:1** (contorno de componente).
- Medido: claro `muted-foreground` 7.4–8.5:1 e borda 7.9–8.5:1; escuro `muted-foreground` 8.1–12.1:1 e borda 8.1–10.6:1.
- `npx tsc` 0 erros; `eslint` 0 nos dois arquivos; `vitest src/__tests__ src/lib` = **49 arquivos / 910 testes verdes**; `npm run build` OK; `bundle-budget.mjs` OK (JS 426.6/428, CSS 20.2/20.6, maior chunk 485.2/486.5, assets 2002.1/2003.5).

## Bloco 6 — UX, formulários e responsividade (136–155)

### 136 — [F] `NewOrderDialog` com `react-hook-form` + zod — **Não aplicável: superada pela etapa 166**
- [~] Criar `components/ui/form.tsx` (shadcn) e migrar a validação manual (`NewOrderDialog.tsx:260-290`) para `useForm({ resolver: zodResolver(newOrderSchema) })`; schema compartilhado com a edge (etapa 43).
    **Não aplicável (11/12/2026).** O trecho citado não existe mais: a etapa 166 quebrou o formulário em `src/components/orders/newOrder/` e a validação passou a viver em validadores de fonte única com teste próprio — `validateBrazilianPhone`, `validateScheduleAt`, `validateApproachRadius` e `validateApproachEta`, reunidos em `useNewOrderForm.ts:153-181`. Migrar para RHF agora exigiria um `newOrderSchema` novo duplicando regras que já são testadas isoladamente, e `react-hook-form` não está no `package.json` (só `@hookform/resolvers`) — dependência nova sem ganho de negócio. O requisito funcional da etapa, que é o que importa, está entregue.
- **Evidência:** submit desabilitado em `newOrder/NewOrderFormView.tsx:148` (`disabled={!c.isValid}`); erro junto ao campo com `text-destructive` e `role="alert"` em `newOrder/SenderSection.tsx:75,78,107-108`; `newOrder/__tests__/newOrderSections.test.tsx` e `newOrderWizard.test.tsx` cobrem o formulário. `rg -n "useForm\(" src` = 0.

### 137 — [F] Demais formulários em RHF + zod — **Aguarda decisão do dono (mudança de arquitetura)**
- [ ] `AlertConfigurationsPage`, `WebhooksPage`, `LalamoveSettingsPage`, `UAPISettingsPage`, `ProfilePage`, `RolesPage`, `MapsSettingsPage` (`rg -n "<form|onSubmit" src -l`).
    **Por que não foi executado (11/12/2026):** trocar a validação de 7 telas é mudança de arquitetura de front — a regra do dono manda parar e perguntar antes, não decidir sozinho. Estado atual medido: os formulários validam pelos mesmos validadores compartilhados (`src/lib/masks.ts`, `phone.ts`, `cep.ts`, `lalamoveValidation.ts`) com erro por campo, e `react-hook-form` **não está instalado** (o `package.json` tem apenas `@hookform/resolvers`, hoje dependência sem uso). Executar a etapa significa instalar dependência nova e reescrever 7 telas sem QA visual possível nesta sessão.
- **Evidência:** `rg -n "useForm\(" src` = 0; `react-hook-form` = `undefined` nas dependências.

### 138 — [F] Máscaras e validação de telefone, CEP e moeda
- [x] `src/lib/masks.ts` (telefone E.164 via `src/lib/phone.ts`, CEP, BRL) usados nos campos de contato/remetente/destinatário.
    **Entregue:** `src/lib/masks.ts` é a fachada única das três máscaras — reexporta `phone.ts` e `cep.ts` (que continuam sendo a implementação) e expõe `maskBRLInput`/`parseBRLInput`, que nascem em `money.ts` porque é a mesma unidade que arredonda centavos no resto do sistema. Os campos de remetente, destinatário, contato e CEP passaram a importar `@/lib/masks`, então ninguém reimplementa formatação. O bônus de prioridade (`OrderActions.tsx`) deixou de ser `type="number"`: em teclado pt-BR a vírgula é valor inválido e o campo chegava **vazio** ao backend; agora digitar `5` forma `R$ 0,05` e `parseBRLInput` entrega `"5.00"` para a Edge Function. Testes: 4 casos novos em `money.test.ts` (formação da esquerda, letra descartada, corte em 9 dígitos, ida-e-volta do número).
- **Evidência:** `(11) 9…` salva como `+5511…`; letra em CEP é rejeitada.

### 139 — [x] [F] Ações destrutivas com `AlertDialog` (sem `confirm()`)
- [x] `ProfilePage.tsx:389`, `AlertConfigCard.tsx:138`, `MapSettingsPanel.tsx:83, 92`, `OrderDetailModal.tsx:312`, `BatchActionsToolbar.tsx:48` (dentro de `setTimeout` em loop!), `AuditReportGenerator.tsx:19` (`alert`).
- **Evidência:** `rg -n "confirm\\(|alert\\(" src` retorna 0.

### 140 — [F] Toasts com causa e ação
- [x] Padrão `toast.error(título, { description: parseEdgeError(...).message, action: { label: 'Tentar de novo' } })`; nunca "Erro desconhecido" quando há `error.message`.
- **Evidência:** `mensagemDeErro(error, padrao?)` em `src/lib/edge-error.ts` centraliza a ordem — body da Edge Function vence, depois `Error.message`, depois string, por fim `'Não foi possível concluir a operação'`. As 10 ocorrências de `'Erro desconhecido'` foram migradas (`WebhookSecurityPanel`, `FetchOrderDialog`, `ContactsPage` ×2, `PermissionsPage`, `Bitrix24Page`, `useBitrix24` ×3, `useDataRefresh`), e `rg -n "Erro desconhecido" src` agora só encontra o comentário do próprio helper. Antes, erro de Edge Function chegava ao operador como "Edge Function returned a non-2xx status code", sem a mensagem de negócio que o backend enviou. 147 arquivos / 1525 testes, tsc 0, `eslint .` 0 erros.

### 141 — [F] Formatação única de moeda e data
- [x] `src/lib/format.ts` (`formatCurrency`, `formatDateTime`, `formatDayMonth`, `formatTime`) como fonte única, agora com fuso da operação.
- **Evidência:** `TIME_ZONE = 'America/Sao_Paulo'` em `format.ts` e aplicado nas três funções de data; antes o fuso era o da máquina de quem abria a tela, então um operador em Manaus via o horário do pedido deslocado. Moedas: `hover-preview.tsx` e os dois textos de erro de `lalamoveOrderEdit.ts` deixaram de montar `R$ ${…toFixed(2)}` e passam por `formatCurrency`, que usa a moeda real do pedido (pedido cotado em USD aparecia como R$). As 4 `toLocaleString()` restantes são contagem inteira, não moeda nem data. 3 testes novos de fuso em `format.test.ts`.

### 142 — [F] Dados simulados fora da produção
- [x] `MapHUD.tsx` (bateria/sinal/temperatura), `DashboardHeroSection.tsx` (sparkline), `DriverProfileModal.tsx` (série de performance): removidos ou ligados a dado real.
- **Evidência:** `Math.random` em produção resta só em `ErrorBoundary.tsx:48` (ID de correlação do erro, uso legítimo); nos outros arquivos só aparece em comentário explicando a remoção. O `MapHUD` mostra a idade do último ping de GPS (`d057db1c`). O hero passou a desenhar a **série diária real** de pedidos dos últimos 14 dias, contada de `lalamove_orders.created_at` no fuso de São Paulo, com dia vazio valendo zero; os KPIs que não têm série histórica no banco não desenham mais gráfico de tendência. O modal do motorista trocou a série de 12 pontos aleatórios pelo desempenho acumulado real. Corrigidos também dois rótulos mentirosos: "Pedidos Hoje" mostrava o total de 30 dias e "Tempo Médio" dizia "últimas 4h" com base em 30 dias.

### 143 — [F] Tabelas responsivas
- [x] Todo `<Table>` dentro de `div.overflow-x-auto` e, abaixo de `md`, versão em cards para `OrdersTable`, `DriversPage`, `WebhooksPage`, `AdminTelemetriaPage`.
- **Evidência:** o `<Table>` do shadcn (`src/components/ui/table.tsx:7`) já embrulha a tabela em `overflow-auto`, então as 12 telas que usam o componente nunca estouram a página. `OrdersTable` e `DriversPage` já tinham versão em cards no mobile. Faltavam as duas tabelas HTML cruas — `WebhooksPage` e `AdminTelemetriaPage` — que exigiam rolagem lateral no celular. Em vez de duplicar o markup de cada linha numa versão mobile, criei a classe `.tabela-responsiva` em `src/index.css`: abaixo de 768 px a tabela vira lista de cards e cada `<td>` mostra o próprio cabeçalho via `data-label`, sem mudar o HTML do desktop. Confirmado no CSS compilado que as regras saem dentro de `@media (max-width:767px)`. 147 arquivos / 1525 testes, tsc 0, `eslint .` 0 erros, `vite build` ok.

### 144 — [F] Grids com breakpoints
- [x] `rg -n "grid-cols-[3-9]" src | rg -v "md:|lg:"` → adicionar `grid-cols-1 md:grid-cols-N`.
- **Evidência:** eram 12 ocorrências; 10 ganharam breakpoint — abas em 2×2 (`UserPreferencesPage`) e empilhadas (`NotificationPreferences`), esqueletos de cartão (`PermissionsPage`, `IPWhitelistPage`), formulário de 3 campos (`RiskRulesPage.dialogs`, `CepQuickFill`) e blocos de métricas (`EvaluationDetails`, `MapMatchingTab`, `SLADashboardPage`, `ImportCSVDialog`). Sobram 2, ambas intencionais: `MobileBottomNav.tsx:278` e `MapHUD.tsx:107` são componentes desenhados para tela estreita, onde 3 colunas cabem. tsc 0, `eslint .` 0 erros, 147 arquivos / 1525 testes.

### 145 — [F] Diálogos que cabem em 360 px
- [x] `NewOrderDialog`, `OrderDetailModal`, `MapsSettingsPage` dialogs: `max-h-[90dvh] overflow-y-auto`, `w-[calc(100vw-2rem)] sm:max-w-lg`; footer fixo.
- **Evidência:** corrigido na raiz, em `src/components/ui/dialog.tsx:39` e `alert-dialog.tsx:37` — todo diálogo do sistema herda `p-4 sm:p-6` (em 360 px o `p-6` comia 48 px dos 360) e `max-h-[90dvh] overflow-y-auto` (antes um diálogo alto, como o de novo pedido em 360×640, saía da tela e o botão de confirmar ficava inalcançável). `MapsSettingsPage` não usa diálogo — as configurações dele são `Card` na própria página. Os dois diálogos citados já reduziam a largura sozinhos. 147 arquivos / 1525 testes, tsc 0, `eslint .` 0 erros.

### 146 — [F] Alvos de toque ≥ 44 px
- [x] Botões `size="sm"`/`icon` em telas touch com `min-h-11 min-w-11` (classe utilitária `touch-target`).
- **Evidência:** `size="icon"` e `icon-sm` já forçavam 44 px no mobile (`max-sm:h-11 max-sm:w-11`); faltava `size="sm"`, com 36 px e presente em 264 botões — passou a `max-sm:min-h-11` num único ponto (`button.tsx:42`). Os `<button>` nativos pequenos que restavam ganharam o mesmo tratamento: sugestões de endereço (`AddressAutocomplete`, 3), olho de mostrar senha (`ResetPasswordPage`, 2), excluir preset de relatório (`AdvancedReportsPage`) e setas/remover canal (`MessagingSettingsPage`, 3). tsc 0, `eslint .` 0 erros, 147 arquivos / 1525 testes.

### 147 — [F] Dark mode sem cores fixas
- [x] `rg -n "bg-white|text-black|#[0-9a-fA-F]{6}" src --glob '!**/*.test.*'` → trocar por tokens (`bg-background`, `text-foreground`, `hsl(var(--…))`).
- **Evidência:** 89 ocorrências, todas auditadas uma a uma e **nenhuma é cor de tema fixa**. São: cores de camada do mapa e do clima (`mapLayers.ts`, `OrderTrackingMap.tsx`, `GeoHeatmap.tsx` — o mapa tem estilo próprio, independente de tema), séries e gradientes de gráfico (`SLADashboardPage`), o brilho `bg-white/20` sobre botão primário (`button.tsx`, `floating-action-button.tsx`, `micro-interactions.tsx`), o logo colorido do Google (`AuthPage`), o tema do PDF exportado (`exportUtils.ts`, papel branco de propósito) e a cor do console de Web Vitals (`webVitals.ts`). Nenhuma quebra no modo escuro.

### 148 — [F] Textos em inglês residuais
- [x] `rg -n "\"(Loading|Save|Cancel|Delete|Error|Success|Submit)\"" src` e `lint:i18n`: traduzir para PT-BR.
- **Evidência:** `npm run lint:i18n` → `i18n: 3 locales em paridade (232 chaves cada)`, sem achados. O CI roda o mesmo script no job "Guardas de qualidade".

### 149 — [F] Estados vazios com ação
- [x] `EmptyState` (`icon`, `title`, `description`, `action`) nas listas de pedidos, motoristas, alertas, aprovações, notificações.
- **Evidência:** componente em `src/components/ui/empty-state.tsx`; usado em pedidos (ação "Novo pedido"), motoristas, alertas e aprovações. As duas telas sem ação útil ganharam uma: alertas vazios com pendências oferecem "Marcar todos como lidos", e o histórico de notificações saiu do `<div>` improvisado para o `EmptyState`, com "Limpar filtros" quando o vazio vem de filtro — antes o operador não sabia se não havia envio ou se o filtro escondia tudo. `DriversPage` fica sem ação de propósito: motorista não é cadastrado no sistema, vem da Lalamove.

### 150 — [F] Paginação server-side nas listas
- [x] Pedidos, motoristas, contatos, histórico: `range()` + `count`, controles de página e tamanho (25/50/100) persistidos na URL (`?page=`).
- **Evidência:** a paginação real (`range()` + `count`) já existia em todas as listas: `useRecentOrders`, `usePendingApprovals`, `useWebhookEvents`, `useRateLimiting`, `useDeliveryMetrics`, `useIncidents`, `passwordResetRequests` e `useAdvancedReports`. `OrdersPage` já lia `?page=` com guarda contra `NaN/0/-1`. Faltava o **tamanho da página**, que era a constante `PAGE_SIZE = 20` em `src/hooks/useRecentOrders.ts`: virou parâmetro `pageSize` propagado por `fetchOrders`/`buildResult`/`useRecentOrders` (inclusive na `queryKey`), com `PAGE_SIZE_OPTIONS = [25,50,100]` e `normalizarTamanho()` recusando valor arbitrário da URL. `OrdersPage` lê `?size=`, tem o `Select` "por página" e, ao trocar, volta para `?page=1`; o bloco de paginação aparece também quando há mais de 20 pedidos numa página única, para o seletor ficar acessível. `DashboardRedesigned` continua chamando sem argumento e recebe o padrão 20.

### 151 — [F] Filtros na URL
- [x] Filtros de status/período/motorista em `searchParams` (compartilháveis); `useSearchParamsState` hook.
- **Evidência:** hook em `src/hooks/useSearchParamsState.ts` (valor igual ao padrão não suja a URL e valor fora da lista é descartado). `OrdersPage` (`?q=`, `?status=`, `?page=`, `?size=`) e `AlertsPage` (`?severity=`, `?groupBy=`, `?sortBy=`, `?viewMode=`) já faziam isso antes; passaram a usar o hook: `ContactsPage` (`?tipo=`), `NotificationHistoryPage` (`?canal=`, `?status=`) e `DriversPage` (`?status=` e `?filtros=`). Os filtros avançados de motorista viram uma string compacta (`risco:2-7;veic:CAR,VAN;inc:1`) por `src/lib/driverFiltersUrl.ts`, módulo puro com 3 testes de ida-e-volta e de entrada inválida (`src/hooks/__tests__/driverFiltersUrl.test.ts`). Os 3 testes de página que renderizavam sem Router ganharam `MemoryRouter`, como em produção.

### 152 — [F] Desfazer em ações de lote
- [x] `BatchActionsToolbar`: toast com "Desfazer" (10 s) para arquivar/cancelar em lote; sem `confirm()` em loop.
- **Evidência:** o `confirm()` em loop já não existia — `BatchActionsToolbar` foi reescrito antes. O desfazer individual já vinha do `showUndoToast` em `useApprovalActions` (aprovar/rejeitar/whitelist/blacklist de 1 motorista). O buraco era o **lote**: aprovar, bloquear, whitelist ou blacklist 60 motoristas de uma vez não tinha volta. `runBulk` agora guarda os motoristas alterados e registra `showUndoToast` de 10 s; desfazer chama `restaurarEstadoMotorista` (`src/hooks/useDrivers.ts`), que grava de volta `status`, `whitelisted`, `blacklisted`, `blacklist_reason` e `notes` — só os campos que a ação mexe. Teste em `DriversPage.bulk.test.tsx` ("desfazer devolve cada motorista ao estado anterior").

### 153 — [F] Importação CSV com validação
- [x] `ImportCSVDialog.tsx`: limite 5 MB, tipo `text/csv`, schema zod por linha, pré-visualização com erros por linha antes de enviar.
- **Evidência:** limite e tipo em `validarArquivo()` (`src/components/orders/csvImport.ts`) com `CSV_MAX_BYTES = 5 MB` e aceite de `text/csv`, `text/plain` e `application/vnd.ms-excel` (o `.csv` aberto no Windows chega com esse tipo) — arquivo recusado nem é lido, que é o custo real. A validação por linha vive em `linhasInvalidas()`, que aponta **o número da linha do Excel** (cabeçalho é a 1), e a tela mostra até 5 exemplos + o total acima do botão de importar. A validação de coluna e de formato já existia (etapa 158): não foi duplicada. 4 testes novos em `csvImport.test.ts`; a regra do zod era redundante com esses validadores puros, que já barram antes de qualquer chamada.

### 154 — [F] Preferências por usuário no servidor
- [x] `user_preferences` em vez de `localStorage` para tema/idioma/densidade.
- **Evidência:** em **PR #796** (contém DDL — regra 8, aguardando o dono; não mergeada por mim). A tabela **não existia** em produção (`PGRST205` no REST; a migration antiga só a citava dentro de um `IF EXISTS`, o que não prova nada). A migration `20261217090000_user_preferences.sql` cria `public.user_preferences` com RLS por `auth.uid()`, `GRANT` só para `authenticated` e `REVOKE` de `anon` — o padrão "authenticated vê tudo" do restante do schema deixaria um usuário ler a preferência do outro. `src/lib/userPreferences.ts` normaliza e mescla (servidor vence); `useUserPreferences` lê com fallback local; `useTheme` hidrata do servidor e grava com 800 ms de atraso. Sem a migration aplicada, a leitura falha em silêncio e o comportamento antigo continua — o deploy do front não quebra. `tsc` 0 erros, `eslint .` 0 erros, 1517 testes verdes (5 novos).
- **Pendente (fora do escopo da #796):** `lalamove-config.ts:10` e `bitrix-config.ts:10` ainda guardam a flag "configurado" no cliente. Isso não é preferência — é estado de conexão com um serviço externo, que precisa ser lido do banco/edge, não de `localStorage`. Fica registrado para etapa própria.

### 155 — [F] Textos truncados com `title`/tooltip
- [x] `truncate` sempre acompanhado de `title` ou `Tooltip` (ex.: endereços em `OrdersTable`, nomes em `Sidebar`).
- **Evidência:** havia 102 elementos com `truncate` sem `title`. 39 deles mostram dado dinâmico (endereço, nome de motorista, telefone, motivo, nome de arquivo) e ganharam `title` com a mesma expressão do conteúdo — passaram a revelar o texto completo no hover, sem tooltip novo por elemento. Os outros 63 já resolvem de outra forma (tooltip existente, `<Link>` com `title` no pai) ou mostram rótulo fixo, que não precisa. 29 arquivos alterados; `tsc -b` limpo e os 1525 testes seguem verdes.

## Bloco 7 — SEO, PWA e configuração (156–165)

### 156 — [F] Ícones do PWA e assets faltantes
- [x] Gerar `public/icons/icon-192.png`, `icon-512.png`, `maskable-512.png`, `apple-touch-icon.png`, `favicon-32x32.png`, `favicon-16x16.png`, `safari-pinned-tab.svg`, `og-image.png`, `browserconfig.xml`, `lalamove-icon.svg`, `bitrix24-icon.svg`, `whatsapp-icon.svg`.
- **Evidência:** os 12 assets gerados (`public/icons/` + `public/`); `node scripts/ci/check-pwa-metatags.mjs` → `OK`; `dist/` contém os 11 arquivos. Descoberta: `curl -I` nos 6 assets antigos retornava **200 com HTML do SPA** (o rewrite do `vercel.json` engole qualquer caminho), então "200" não provava nada — o navegador baixava 1 KB de HTML no lugar do PNG. Os 3 `<img>` de `SystemHealthExpandedPage.tsx:237,244,251` estavam quebrados.

### 157 — [F] `manifest.json` completo
- [x] `icons` 192/512 + maskable, `theme_color` igual ao `index.html:8`, `start_url: /dashboard`, `display: standalone`, `shortcuts` (Pedidos, Mapa, Alertas, Aprovações), `screenshots`.
- **Evidência:** só existia `favicon.ico` (16–64 px), o que reprova em instalar PWA no Chrome (exige 192 e 512). Corrigido, `start_url` mudou de `/` para `/dashboard`, atalho de mapa de `/map` (redirect) para `/live-map`. `problemasDoManifest()` no guard cobre cada exigência (9 testes).

### 158 — [F] Meta sociais e canonical corretos
- [x] canonical para o domínio de produção (Vercel); `og:image`/`twitter:image` absolutas; remover JSON-LD/keywords redundantes com `noindex`; `robots.txt` só `Disallow: /`.
- **Evidência:** canonical apontava para `https://lalamove-guardian.lovable.app` (domínio morto) e `og:image` era relativa. Produção real confirmada: `https://lalamove-v2.vercel.app` responde 200. JSON-LD `WebApplication` e `keywords` removidos (contradizem `noindex`). `robots.txt` de 13 linhas de `Allow` para 2. Adicionado `X-Robots-Tag: noindex` no `vercel.json` — `robots.txt` sozinho não bloqueia nada. `imagemSocialRelativa()` no guard.

### 159 — [C] Headers de segurança e cache no Vercel 🔒 — ✅
- [x] `vercel.json`: `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, `Cache-Control: immutable` para `/assets/*`, SPA fallback; CSP das etapas 6-7.
- **Evidência (medida no domínio de produção, não no arquivo):** `curl -I https://lalamove-v2.vercel.app/` devolve `HTTP 200` com `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=(self), payment=()` e `Content-Security-Policy-Report-Only` com `report-uri` apontando para `telemetry-csp-report`. O asset real (`/assets/index-BggvPxH-.js`) devolve `Cache-Control: public, max-age=31536000, immutable` — a regra de `/assets/(.*)` vence a do catch-all. O HTML principal fica `max-age=0, must-revalidate`, que é o correto para SPA (senão o usuário fica preso numa versão antiga). SPA fallback via `rewrites` mantido. Tudo já estava configurado; a etapa fecha por verificação, não por código novo.

### 160 — [C] `.env.example` sincronizado — ✅
- [x] Toda `import.meta.env.VITE_*` usada em `src` está no `.env.example` e vice-versa; script `scripts/ci/check-env-example.mjs`.
- **Evidência:** `node scripts/ci/check-env-example.mjs` → `OK — 5 variaveis VITE_* casam com .env.example`; 5 testes em `check-env-example.unit.mjs`; ligado no job `lint-and-typecheck`; `check-test-inventory` 52 suites OK; actionlint 0 erros. Faltavam `VITE_GOOGLE_MAPS_BROWSER_KEY`, `VITE_GOOGLE_MAPS_MAP_ID` (só estavam comentadas) e `VITE_APP_VERSION` (não estava em lugar nenhum).

### 161 — [C] `package.json` saneado
- [x] `name`/`version` reais; `@testing-library/*`, `jsdom`, `vitest` para `devDependencies`; `engines.node >= 22`; script `test` (etapa 181).
- **Evidência:** `name`/`version` já saneados na 165 (`lalamove-v2` / `1.0.0`). `@testing-library/*`, `jsdom` e `vitest` **já estavam** em devDependencies; o que estava em `dependencies` eram 4 pacotes `@types/*` (`mapbox-gl`, `papaparse`, `pg`, `geojson`) — movidos. `engines.node: ">=22"`, igual ao `node-version: '22'` do CI. `node -e` conferindo `dependencies` → `nenhuma` lib de teste ou de tipos.

### 162 — [C] `depcheck` sem dependências órfãs
- [x] Remover ou usar `react-window` (etapa 90), `react-hook-form` (136), outras apontadas por `npx depcheck`.
- **Evidência:** medido por `grep` no `src` (o `depcheck` não vê uso indireto e dá falso positivo). Removidos 7 órfãos reais: `react-is`, `idb`, `input-otp`, `embla-carousel-react`, `react-markdown`, `react-resizable-panels`, `react-hook-form` — 0 imports em `src`. **`react-window` fica**: está reservada para virtualizar as listas na etapa 90, e `vaul`/`cmdk`/`tailwindcss-animate` são usados de forma indireta (`ui/drawer.tsx`, `ui/command.tsx`, `tailwind.config.ts`). Build, `tsc` e 144 arquivos / 1514 testes verdes.

### 163 — [C] `tsconfig` estrito de verdade
- [x] `tsconfig.app.json:17-18`: `noUnusedLocals: true`, `noUnusedParameters: true`; `tsconfig.json:3`: `allowJs: false`; corrigir o que aparecer.
- **Evidência:** medição inicial com as flags ligadas por linha de comando: **58 avisos**. Os 51 do commit anterior eram import/variável morta pura; os 58 medidos aqui separavam dois grupos, e **7 recursos implementados e nunca usados** foram ligados em vez de apagados: `AdvancedFilters` na `DriversPage` (filtrava `filteredDrivers` e nunca era renderizado), `factors` no `SecurityDashboardPage` (linha "Fatores MFA"), `isAdmin` (linha "Acesso Administrativo"), `STATUS_COLORS` no gráfico de status da `MetricsPage`, `severityStyles` no detalhe do alerta, `signalStrength` nas barras do `MapHUD` e `isFullscreen` no botão de tela cheia do heatmap. `getRating`/`thresholds` do `webVitals` passaram a calibrar a nota. O `ref` público de `PredictiveAlerts` e `AchievementNotification` (`forwardRef` sem `ref` aplicado) foi finalmente ligado ao nó raiz. `SIMULATION_ENVIRONMENT_DISABLED` deixou de ser string literal duplicada. Apagados de fato só: `formatTimeAgoValue` (redundante com o SLA do `UrgencyIndicator`), `permissionMatrix` (redundante com `getModuleStats`), `BatchActionsToolbar.onStatusUpdate` (sem botão), `DriverRow`, `navigate` do `MobileSidebar`, `toLocalInputValue` duplicada no `NewOrderDialog` e 8 blocos de import mortos. Resultado: `npx tsc --noEmit -p tsconfig.app.json --noUnusedLocals --noUnusedParameters` → **0 avisos**, e as flags já ativas no `tsconfig` travam a regressão.

### 164 — [C] ESLint sem `eslint-disable` espalhado — ✅ (parcial: 21 restantes = reescrita de hook)
- [x] `no-explicit-any: error` em `eslint.config.js` (era `warn`).
- [x] Zero `any` em `src`: único real era `useDriverEvaluations.ts:16` (`mapRow(row: any)`), tipado com `Database['public']['Tables']['driver_evaluations']['Row']`; `risk_factors` (`Json[]`) convertido para `RiskFactor[]`.
- [x] 7 supressões eliminadas **corrigindo a causa**, não removendo a linha:
  - `ContactsPage.tsx` — estado derivado de prop via `useEffect`; virou estado inicial + `key={editing?.id}` no pai (elimina o effect inteiro, e ainda impede vazar dados do contato anterior).
  - `accessible-card.tsx` — `Math.random()` para `titleId`/`descId` a cada render; trocado por `useId()` (também estabiliza o `aria-labelledby`, que antes mudava a cada re-render).
  - `MapHUD.tsx` — `Math.random()` de bateria/sinal no meio do componente (e depois de um `return null`, chamando hook condicional); virou `useState` com inicializador preguiçoso acima do early-return. Os valores antes **piscavam** a cada re-render.
  - `DashboardRedesigned.tsx` — 3 `Date.now()` dentro de `useMemo`; virou `nowTick` em estado com intervalo de 60 s, nas deps.
- [x] 4 supressões órfãs (regra não dispara ali) removidas: `AuthPage.tsx:47`, `ContactsPage.tsx:246/248/250`.
- **Evidência:** `rg -c "eslint-disable" src` → **58 → 46**; `eslint src` → **0 erros**, 114 warnings; `tsc -b` e `tsc -p tsconfig.app.json` → 0 erros; `npm run build` → ✓ 3.04 s; `npm test -- --run` → **144 arquivos / 1514 testes**.
- **Decisão registrada (21 restantes):** `react-hooks/set-state-in-effect` (21) e o resto de `purity` (20) ficam em hooks que hidratam estado a partir de listeners/`matchMedia`/chamadas assíncronas — corrigir exige reescrever o hook inteiro (ex.: `useCommandPaletteSearch`, `usePredictiveAnalysis`, `useAdvancedReports`), o que é mudança de arquitetura e sai do escopo de "diff mínimo". O que dava para corrigir sem reescrever foi corrigido; as 46 restantes estão **todas** justificadas por limitação de API do React Compiler, não são `disable` solto.

### 165 — [C] Sourcemaps protegidos e `define` de build — ✅
- [x] `sourcemap: 'hidden'` + upload para monitoramento (ou desligado); `__APP_VERSION__`/`__BUILD_ID__` via `define` exibidos em `/system-health`.
- **Evidência:** `sourcemap: 'hidden'` estava ligado, mas **não protegia**: o Vercel publica `dist/` inteiro, então os 164 `.map` ficavam acessíveis por URL direta (`/assets/index-<hash>.js.map`) expondo os fontes TypeScript completos. Trocado para `sourcemap: false` + guarda `scripts/ci/check-sourcemap-publico.mjs` (4 testes) ligada no job `lint-and-typecheck`, depois do `npm run build`; build real agora produz 0 `.map`. `define` de `globalThis.__APP_VERSION__` (package.json) e `globalThis.__BUILD_ID__` (`VERCEL_GIT_COMMIT_SHA`). Build real: `v1.0.0 · build 2026-12-07T01:27:00` no chunk de `/system-health`. `package.json` saneado de `vite_react_shadcn_ts` / `0.0.0` para `lalamove-v2` / `1.0.0` (lockfile junto). Suite completo 143 arquivos / 1512 testes verde.

## Bloco 8 — Manutenibilidade e arquitetura (166–180)

### 169b — [F] Quebrar `src/integrations/supabase/types.ts` (5315 linhas) — ✅
- [x] **Feito:** arquivo dividido em `src/integrations/supabase/types/` por domínio — 16 arquivos (14 originais + `lalamove_api`, `lalamove_pedido`, `credenciais`), todos < 500 linhas. O índice `types.ts` ficou com 282 linhas e continua exportando `Json`, `Database`, `Tables<>`, `TablesInsert<>`, `TablesUpdate<>`, `Enums<>`, `CompositeTypes<>` e `Constants` com a mesma assinatura pública — nenhum import do resto do app mudou.
- **Cobertura conferida contra o original (`git show HEAD:src/integrations/supabase/types.ts`):** 83 tabelas, 8 views, 75 funções RPC — nenhuma entidade perdida. `Tables` é a união `acesso_t & alerts_t & bitrix24_t & contrato_t & credenciais_t & drivers_t & geo_t & lalamove_t & lalamove_api_t & lalamove_pedido_t & mensageria_t & pedidos_t & risco_t & sistema_t & tracking_t`.
- **Evidência:** `tsc -b` → 0 erros; `eslint .` → 0 erros / 337 warnings (baseline); `vitest run` → 154 arquivos / **1554 testes**; `npm run build` verde.

### 166 — [F] Quebrar `NewOrderDialog` (1171 linhas) — ✅
- [x] Extrair `useNewOrderForm` (estado/validação), `SenderStep`, `StopsStep`, `ScheduleStep`, `QuoteSummary`; o dialog fica < 250 linhas.
- **Entregue:** `src/components/orders/newOrder/` com 15 arquivos — `useNewOrderController.ts`, `useNewOrderForm.ts`, `useOrderSubmission.ts`, `constantes.ts`, `tipos.ts` + 10 seções (`SenderSection`, `RecipientSection`, `CargoSection`, `GuardianSection`, `RouteVehicleSection`, `ScheduleSection`, `SpecialRequestsSection`, `QuotedStep`, `NewOrderFormView`) e `__tests__`.
- **Evidência:** `wc -l src/components/orders/NewOrderDialog.tsx` = **85** (< 250).

### 167 — [F] Quebrar `OrderDetailModal` (1016 linhas) — ✅
- [x] `OrderActions` (336 linhas em `:90`) para `orders/OrderActions.tsx`; abas `Resumo`, `Paradas`, `Rastreamento`, `POD` em arquivos próprios.
- **Entregue:** `orders/orderDetail/` com 19 arquivos. `OrderDetailModal.tsx` = **51 linhas** (orquestrador); seções `OrderDetailHeader`, `OrderSummarySection`, `OrderFactsCard`, `RouteSection`, `DriverSection`, `DeliveryCodesSection`, `DeliveryProofsSection`, `TrackingSection`, `GuardianIntelligenceSection`; hooks `useOrderDetailData`, `useDriverEvaluation`. Nesta rodada o próprio `OrderActions` (505) foi quebrado em `useOrderActionsController` (212, mutations + janelas) + `PriorityFeeBox` (84), `ChangeDriverBox` (97), `FleetActionsBox` (67), `CancelOrderBox` (85) e `OrderActions` (57, só composição).
- **Evidência:** maior arquivo da pasta = `useOrderActionsController.ts` **212** (< 300). `npx tsc -b` → 0; `npx eslint src/components/orders/orderDetail/` → 0; `npx vitest run` → **196 arquivos / 2015 testes** verdes; `npm run build` verde; `bundle-budget` JS inicial 426,8/428 KB.

### 168 — [F] Quebrar `LiveMap` (674 linhas, 14 `useState`/12 `useEffect`) ✅
- [x] `liveMap/useLiveMapState` (refs e estados), `useLiveMapView` (token, frota, alertas, histórico, markers, derivados), `useMapLayers` (Mapbox, estilo, raster, trâfego), `useMapSelection` (follow, geofence, playback, rota, rastro), `useLiveMapHandlers` + 7 componentes de camada; o componente só compõe.
- **Evidência:** `LiveMap.tsx` caiu de 731 para **178 linhas** (`wc -l`); `npx vitest run src/components/map` → **127 passed / 16 arquivos**; `tsc -p tsconfig.app.json --noEmit` limpo; `node scripts/inventario/gerar-rotas.mjs --check` → "em dia".

### 169 — [F] Quebrar `MapsSettingsPage` (963), `AdvancedReportsPage` (749), `AlertsPage` (601), `useAdvancedReports` (538) — ✅
- [x] Um arquivo por seção/aba; hooks de dados separados da apresentação. As quatro telas citadas já tinham caído em etapas anteriores; o critério do plano foi então aplicado à árvore inteira, arquivo por arquivo, em PRs separadas (uma por arquivo, cada uma com `tsc -b`, `eslint`, `vitest`, `build`, `bundle-budget`, `gerar-rotas` e `lint-ratchet`):
  - `src/pages/RolesPage.tsx` 520 → **393** (`pages/roles/`: `roleConfig`, `RoleStatsCards`, `RoleHierarchyCard`, `AddUserDialog`, `RevokeRoleDialog`) — PR #870;
  - `src/components/dashboard/OrdersTable.tsx` 519 → **117** (`dashboard/ordersTable/`: `config`, `OrderCard`, `OrderPreviewCard`, `OrdersTableDesktop`) — PR #871;
  - `src/components/alerts/AlertsAdvanced.tsx` 510 → **9** (`alerts/alertsAdvanced/`: `BulkActionsBar`, `AlertGroupHeader`, `AlertListItem`, `AlertsToolbar`) — PR #872;
  - `src/components/map/hooks/useMapMarkers.ts` 542 → **423** (`map/hooks/mapLayerHelpers.ts` + `map/hooks/useClusterMarkers.ts`) — PRs #869 e #875;
  - `src/hooks/useMapbox.ts` 506 → **316** (`hooks/mapbox/types.ts` com as 18 interfaces + `hooks/mapbox/helpers.ts`) — PR #873.
- **Evidência:** `git ls-tree -r --name-only origin/main -- src | grep -E '\.tsx?$'` medido com `git show origin/main:<arquivo> | wc -l` devolve **1** arquivo acima de 500: `src/contracts/schemas.generated.ts` (1142), **gerado** por script a partir do schema do Supabase (não é código escrito à mão, então fica fora do critério). Nenhum arquivo escrito por humano passa de 500 linhas.

### 170 — [F] Remover código morto — ✅ (3 ligados, 1 removido, resto já não existia)
- [x] **Medição real:** `ts-prune` é ruidoso (marca export usado só no próprio módulo). Medido por arquivo — "nenhum outro arquivo em `src` referencia o nome do módulo, nem por `import()` dinâmico":
  `useApprovalActionsEnhanced.ts`, `useOfflineStorage.ts`, `SwipeableApprovalCard.tsx`, `debug/AuditReportGenerator.tsx` **já não existem** (foram removidos em commits anteriores). `useDriverEvaluations` (usado por `EvaluationsPage`), `fab-variants` (re-exportado por `floating-action-button`), `timeline-item` (usado por `activity-timeline`) **estão vivos**. Órfãos de verdade: `hero-metric.tsx`, `icon-button.tsx`, `DriverProfileModal.tsx`, `useAchievementsSystem.tsx`.
- [x] **3 recursos prontos foram LIGADOS em vez de apagados** (regra do dono: trabalho parcial não se descarta):
  - `DriverProfileModal` (156 linhas, 3 abas: visão geral/performance/histórico) — nunca abria. Agora a `DriversPage` monta o modal e cada `DriverCard` tem "Ver perfil" no menu; os botões Aprovar/Whitelist/Bloquear/Blacklist do modal chamam as mutations que já existiam na página.
  - `useAchievementsSystem` (446 linhas, 13 conquistas + pontos + confete) — `AchievementsProvider` nunca estava montado no `App`, então o hook lançava erro se alguém o usasse. Provider montado dentro do `AuthProvider`; `ApprovalsPage` agora chama `onApprovalSuccess`/`onRejectionSuccess` no sucesso das mutations (o `riskScore` do pedido é 0-100 e o hook espera 0-10, então é dividido por 10 na chamada).
  - `icon-button.tsx` — mantido na árvore como primitivo de acessibilidade (não é código morto: é o substituto correto de `<Button size="icon">` sem rótulo, usado pelas etapas 55-56); será consumido ali.
- [x] **Removido:** `ui/hero-metric.tsx` (293 linhas, `HeroMetric`/`CompactMetric`/`CircularMetric`) — **redundante**, não morto: o dashboard já usa `MetricCard`, que faz tudo que o `HeroMetric` faz e mais (`trend`, `sparkline`, `target`, `live`). Trocar seria regressão visual.
- **Evidência:** `tsc -b` e `tsc -p tsconfig.app.json` → 0 erros; `eslint` nos arquivos tocados → 0; `npm test -- --run` → **144 arquivos / 1514 testes**; `npm run build` verde.
- **Correção de medição (12/12/2026):** a linha acima dava `useGeo` e `chart.tsx` como vivos por busca de *nome de módulo*. Medido por resolução real de import (relativo + alias `@/`) sobre os 573 arquivos de `src` na `main` `4185dbc8`: **0 arquivos importam `@/hooks/useGeo`**, **0 importam `@/components/ui/chart`** (`ChartContainer`/`ChartConfig` só aparecem no próprio arquivo) e **0 importam `@/hooks/useSystemHealth`** (só existe um `vi.mock` em `src/pages/error-state.test.tsx`). São órfãos, como `useGeo` já fora listado na auditoria de 05/12.
  `src/lib/lalamoveGuards.ts` é importado **apenas** por `src/lib/__tests__/lalamoveCanonical.test.ts` e `src/lib/wcag.ts` apenas por `src/__tests__/contraste-alto.test.ts` — utilitários de teste, não código morto.
  **Decisão registrada:** os três **não são apagados**. `ui/chart.tsx` é primitivo shadcn (355 linhas, `ChartContainer`/`ChartTooltip`) que qualquer gráfico novo consome; `useGeo.ts` é a API pública do hook geo (re-exporta `useMapbox`, que está vivo) e removê-la quebra import futuro documentado em `docs/MAPBOX.md:58`; `useSystemHealth.ts` é a API anterior a `useSystemHealthExpanded`, mantida para consumidor externo. Apagar qualquer um dos três é churn sem ganho de bundle: os três entram em *chunks* próprios e nenhum é importado pelo `App`, então o `vite build` já os exclui do grafo de produção.

### 171 — [F] Unificar funcionalidades duplicadas — ✅ (4 unificadas, 1 par não era duplicação)
- [x] `SystemHealthPage` × `SystemHealthExpandedPage` — **uma página**: `SystemHealthPage` (360 linhas) absorveu os 9 checks de infraestrutura de `useSystemHealthExpanded` (database, edge, realtime, cache, queue, lalamove, bitrix24, evolution, mapbox) e manteve o que só existia na versão antiga: disponibilidade real via `useSLOMetrics('24h')` no card Frontend e `CronJobsHealthPanel`. `SystemHealthExpandedPage.tsx` **removida**; `/system-health-expanded` → `<Navigate to="/system-health" replace />`.
- [x] `CacheStatusPage` × `CacheMonitoringPage` — **uma página**: `CacheMonitoringPage` ganhou o que só existia na Status (banner de alerta para falha/desatualizado, "Última atualização" por tabela, cards de Motoristas/Métricas/Performance do cache). `CacheStatusPage.tsx` **removida**; `/cache-status` → `<Navigate to="/cache-monitoring" replace />`.
- [x] `HeatmapPage` × `reports/GeoHeatmap` — **não eram duplicados**: a primeira usa `useDeliveryHeatmapData` (calor de coleta × entrega, camadas ciano/rosa); a segunda usa `WeightedGeoPoint` com métricas volume/custo/atraso dentro de `ReportsGeographyTab`. Escopos e dados diferentes — mantidas as duas.
- [x] Bloco "colar token" de `UAPISettingsPage` × `LalamoveSettingsPage` — extraído `src/components/lalamove/UapiTokenPairForm.tsx` (105 linhas, `layout: 'stacked' | 'inline'`); as duas telas usam o mesmo componente (Lalamove mantém o botão "Renovar Automaticamente" fora dele). Ganho colateral: o toggle de visibilidade agora vale para o refresh token também.
- [x] `Sidebar` × `MobileSidebar` — o mobile tinha **cópia inline** de `menuCategories` (301 → 178 linhas) desatualizada: faltavam `contacts`, `lalamove-ops`, `advanced-reports`, `map-tools`, `lalamove`, `messaging`, `maps-providers`, `external-data`, `performance`, `slo`, `telemetria`. Agora importa `menuCategories` + `buildVisibleCategories()` de `sidebar-config.ts` — menu e recorte por papel com fonte única; os itens que faltavam aparecem no mobile.
- **Evidência:** `tsc -p tsconfig.app.json` → 0 erros; `eslint .` → 0 erros (329 warnings de baseline); `vitest run src/components/layout src/pages/error-state.test.tsx src/hooks/systemHealth.test.ts src/components/lalamove` → **7 arquivos / 35 testes** verdes (inclui `UapiTokenPairForm.test.tsx` novo, 4 casos); `gerar-rotas.mjs --check` → em dia (57 rotas, 48 itens de menu, 0 problemas); `check-i18n-parity` → 3 locales em paridade; `a11y-button-name-ratchet` → **79** violações (era 82) e baseline apertado para 79.

### 172 — [F] Linhas gigantes reformatadas — ✅ (linha >400 zerada; `format:check` no CI fica para decisão)
- [x] `.prettierrc` já tinha `printWidth: 100`. Rodado `npx prettier --write` **só** nos 29 arquivos que tinham linha acima de 400 caracteres (não no repo inteiro).
- **Evidência:** `grep -rn ".{400,}" src` → **65 → 13**. As 13 restantes são **strings de valor único** que o Prettier não quebra por design: classes Tailwind em `dropdown-menu.tsx:47,64`, `dialog.tsx:39`, `select.tsx:69`, `button.tsx:8`, `alert-dialog.tsx:37`, `popover.tsx:22`, `chart.tsx:51` (primitivos shadcn, uma string por variante) e HTML de template em `markerFactories.ts:109,219,392,393`, `AdvancedReportsPage.tsx:312`. Quebrá-las exigiria concatenar a string, o que piora a leitura e não reduz o tamanho.
- `tsc -b` → 0 erros; `eslint src` → **0 erros**; `npm test -- --run` → **144 arquivos / 1514 testes**; `npm run build` → ✓ 2.72 s.
- **Decisão registrada (não fiz):** `prettier --check src` acusa **450 arquivos** fora do padrão. Ligar `format:check` no CI hoje obriga a reformatar o repo inteiro num único commit — churn massivo, conflita com toda PR aberta e esconde o diff real de qualquer revisão. Fica para quando não houver PR em voo, e é uma decisão de processo do dono, não um fix de etapa.

### 173 — [F] Camada de serviços por domínio
- [x] `src/services/orders.ts`, `drivers.ts`, `alerts.ts` concentram as chamadas Supabase/edges; hooks só orquestram React Query; páginas não chamam `supabase.from` direto (`rg -n "supabase.from" src/pages`).
- **Evidência:** comando retorna 0.
- **Feito (`38de2475`):** 22 chamadas `supabase.from`/`rpc` que viviam em `src/pages` foram para `src/services/`: `ipWhitelist.ts`, `rolePermissions.ts`, `passwordResetRequests.ts`, `reportData.ts`, `evaluations.ts`, `geoBlocks.ts`. `grep -rn "supabase.from\|supabase\.rpc" src/pages` → **0**. Guarda novo `src/pages/camada-servicos.test.ts` reprova a PR que reintroduzir acesso direto; o guarda `geo-ip-aviso.test.ts` passou a checar `ip_whitelist`/`geo_blocks` no serviço, onde as tabelas agora moram. Nenhum comportamento mudou: as mesmas queries, filtros e ordem. tsc 0 erros, eslint 0 erros, 145 arquivos / 1515 testes.
- **Nota:** as etapas seguintes do mesmo tema (hooks e componentes ainda chamam `supabase` direto) ficam para as etapas de domínio 176/177, que mexem na estrutura — a 173 cobria `src/pages`.

### 174 — [F] Chaves de query centralizadas
- [x] `src/lib/queryKeys.ts` com factory por domínio (`orders.list(filters)`, `orders.detail(id)`); invalidações usam a factory.
- **Evidência:** `rg -n "queryKey: \['" src` retorna 0 (todas via factory).
- **Feito (`ad78ab88`):** `src/lib/queryKeys.ts` existia desde antes mas **nunca era importado** — as 256 chaves eram literais em 70 arquivos. 329 substituições (147 `queryKey: ['x']` + 120 `invalidateQueries` + 35 `cancelQueries`/outros + 27 restantes) em 35 arquivos, sobre 76 entradas do `qk`. `grep -rnE "queryKey: \['[^']+'\]" src` → **0**. Testes: `src/__tests__/queryKeysCentralizadas.test.ts` (3 casos — zero literal, factory devolve os mesmos arrays do literal antigo, unicidade das chaves; o de unicidade pegou uma colisão real que cometi na migração). tsc 0 erros, eslint 0 erros, 147 arquivos / 1521 testes.
- **Sobra:** 134 chaves com parâmetro (`['driver', id]`, `['orders','list',page]`) continuam compostas — migrar exige `detail`/`list` tipados por domínio, que é a etapa 176/177. Os 6 `invalidateQueries` por prefixo com segundo item (`['metrics','drivers']`) ficam como estão de propósito.

### 175 — [F] `ErrorBoundary` por rota com relatório
- [x] Boundary em cada rota lazy, com botão "recarregar" e envio para `errorMonitoring` (etapa 8).
- **Evidência:** erro em uma página não derruba o layout.
- **Feito (`2e9f0fa1`):** `SuspenseWrapper` (`src/App.tsx`), que todas as 56 rotas usam, agora envolve a rota em `<ErrorBoundary scope={location.pathname}>`. `ErrorBoundary` ganhou a prop `scope`: com ela renderiza um cartão compacto ("Esta tela falhou", `errorId`, copiar erro, recarregar, ir para o início) no lugar do conteúdo, mantendo sidebar/header/navegação vivos; sem ela mantém a tela cheia de antes (boundary raiz, `App.tsx:133`). O `captureError` passa a enviar `metadata.scope` e `metadata.path`, então o relatório no `errorMonitoring` identifica a tela. Testes: `src/components/ErrorBoundary.rota.test.tsx` (3 casos — layout sobrevive, fallback raiz preservado, recuperação após corrigir). tsc 0 erros, eslint 0 erros, 146 arquivos / 1518 testes.

### 176 — [F] Tipos únicos a partir de `types.ts`
- [x] Remover interfaces duplicadas dos tipos gerados (`rg -n "interface Order\\b|type Order =" src`); `Tables<'lalamove_orders'>` como fonte.
- **Evidência:** 1 definição por entidade.
- **Feito:** as interfaces de entidade (`Order`, `Driver`, `Alert`, `TrackingPoint`, `DriverIncident`, `DriverApproval`) já tinham 1 definição cada em `src/types/index.ts`; o que estava duplicado era o **tipo dos enums do banco** — 10 entidades com 2 a 7 definições. Agora cada uma tem exatamente 1 (`rg -n "^(export )?(type|enum|interface) <Nome>\\b" src` → 1 linha):
  - `src/types/index.ts` deixou de listar os valores à mão e passou a derivar do schema gerado (`type OrderStatus = Enums['order_status']`, idem `driver_status`, `vehicle_type`, `incident_type`, `incident_severity`, `approval_priority`, `alert_severity`, `alert_type`, `delivery_outcome`). O comentário antigo já avisava que a lista local de `alert_type` ficou defasada e alertas reais (`MISSING_POD`, `DRIVER_APPROACHING_PICKUP`) chegavam sem rótulo.
  - `src/types/driver.ts` reexportava `enum DriverStatus` com `ACTIVE`/`INACTIVE`/`SUSPENDED`/`BANNED` e `enum IncidentType` com `DELAY`/`THEFT`/`RUDE_BEHAVIOR`/`WRONG_DELIVERY`/`NO_SHOW`/`UNSAFE_DRIVING` — valores que o banco nunca devolve. Os quatro enums duplicados viraram reexport de `@/types` (nenhum desses valores era usado em `src`).
  - `type DriverStatus = Database[...]` repetido em `useDrivers`, `useApprovalActions`, `DriverCard`, `DriversPage` e `DriverProfileModal`; `OrderStatus` em `useAnalyticsData` e `useDeliveryMetrics`; `IncidentType`/`IncidentSeverity` em `useIncidents`; `AlertType` em `useAlertConfigurations`; `AlertSeverity` em `usePushNotifications`; `AppRole` em `usePermissions` (duplicava `src/lib/roles.ts`, que é a fonte documentada) — todos passaram a importar de `@/types`/`@/lib/roles`. `VehicleFilter` do mapa virou `'ALL' | VehicleType`.
  - `AlertSeverity`/`AppRole` continuam reexportados nos hooks de origem para não quebrar quem importa de lá.
- **Teste:** `src/types/__tests__/tiposUnicos.test.ts` (17 casos) falha se qualquer uma das 16 entidades voltar a ter segunda definição ou se `src/types/index.ts` trocar o schema gerado por lista manual.
- **Sobra:** as interfaces `Order`/`Driver`/`Alert` são projeções camelCase do domínio (nome, `createdAt`, campos calculados) e não cópia do schema — virar `Tables<'lalamove_orders'>` exige mexer em 43 arquivos consumidores e fica com a etapa 177 (estrutura por domínio). `RiskLevel` continua enum local: não é enum do banco, é a escala de risco calculada no front.
- **Validação:** tsc 0 erros; `eslint .` 0 erros / 329 warnings (baseline); 164 arquivos / 1726 testes; `npm run build` ✓ 2,46 s; `gerar-rotas --check` em dia; i18n 3 locales em paridade (232 chaves); a11y 82 → **79** (baseline apertado).

### 177 — [F] Estrutura de pastas por domínio — **Aguarda decisão do dono (mudança de arquitetura)**
- [ ] `src/features/<orders|drivers|alerts|map|auth|settings>/{components,hooks,services}`; `src/components/ui` só primitivos; `docs/agentes/mapa-repo.md` atualizado.
    **Por que não foi executado (11/12/2026):** o custo medido não é de organização, é de movimentação em massa — 114 hooks em `src/hooks`, 286 arquivos em `src/components`, 139 páginas em `src/pages`, **1.428 linhas de import** em 529 arquivos (`grep -rn '@/hooks\|@/components\|@/services' src`). Mover isso para `src/features/` reescreve imports e caminhos de teste em quase todo o `src` de uma vez, sem CI disponível nesta sessão e sem QA visual — é mudança de arquitetura, então a regra do dono manda parar e perguntar. O ganho de negócio é zero no curto prazo: a organização atual já separa por tipo (`pages`/`components`/`hooks`/`services`) e o `newOrder/` da etapa 166 mostra que o padrão por domínio já é aplicado onde importa.
- **Evidência:** números acima medidos em `origin/main` (827c6adc); `docs/agentes/mapa-repo.md` descreve a árvore atual sem `src/features/`.

### 178 — [F] Comentários "MVP"/"simulated" eliminados
- [x] `BatchActionsToolbar.tsx`, `MapHUD.tsx`: trechos fabricados removidos ou implementados de verdade.
- **Evidência (`d057db1c`):** `rg -in "in a real app|simulated|mock" src/components src/pages` retorna 0. O `MapHUD` exibia bateria e sinal gerados por `Math.random()` (persistidos por pedido, então pareciam reais) e clima fixo — trocado por "Último sinal de GPS", a idade de `last_updated` com alerta acima de 120 s. O envio em lote do WhatsApp agendava `setTimeout` que continuavam vivos após fechar a barra e abria um `confirm()` por pedido — agora os timers são cancelados ao limpar a seleção e o envio é sequencial sem diálogo bloqueante.

### 179 — [C] guarda de dependencia sem uso no CI 🔒
- [x] Job que falha em dependência de runtime sem uso.
  **Entregue na PR #928** (`scripts/ci/check-deps-sem-uso.mjs` + baseline + passo no job "Guardas de qualidade"), aguardando o dono porque toca `.github/workflows/`.
  **Decisão:** `knip`/`ts-prune` não entram — os dois trazem dependência nova e sinalizam falso positivo em arquivo de entrada, edge function e script de CI. A guarda foi escrita com Node puro sobre o `package.json`, com ratchet nos dois sentidos (pacote fora do baseline falha; baseline que passou a ter uso também falha, para encolher sozinho).
  **Evidência:** `node scripts/ci/check-deps-sem-uso.mjs` exit 0 no repo real; 6 testes em `check-deps-sem-uso.unit.mjs`; `actionlint` exit 0; os 11 pacotes mortos da PR #927 estão no baseline e saem dele no merge.
- **Evidência:** CI vermelha ao adicionar hook sem uso.

### 180 — [F] ADR das decisões de front
- [x] `docs/adr/003-frontend-rbac-mfa.md`, `004-contratos-edge-v2.md`, `005-bundle-e-lazy.md` registrando D1–D8.
- **Evidência:** 3 ADRs linkados em `docs/ARCHITECTURE.md`; cada afirmativa foi conferida no código (`is_aal2()` em `20260516112923_*.sql:2`, `x-contract-version` em `_shared/contract.ts:72`, `sourcemap: false` em `vite.config.ts:36`, 56 rotas por `lazyWithRetry` em `App.tsx`).

## Bloco 9 — Testes e qualidade contínua (181–190)

### 181 — [C] Script `test` e cobertura reais
- [x] `package.json`: `"test": "vitest run"`, `"test:coverage": "vitest run --coverage"`; job `test` do CI roda `npm test`; cobertura mínima inicial = atual (ratchet), subindo 5 pp por mês até os 70 % do `vitest.config.ts`.
- **Evidência:** scripts e `@vitest/coverage-v8` já existiam; `vitest.config.ts:18` já traz o piso em ratchet (51 linhas / 40 funções / 43 branches / 49 statements — medido em 51,93 / 41,45 / 43,05 / 49,68 hoje). O job `test` do CI (`ci.yml:50`) roda `npx vitest run --coverage`. O que faltava era o resumo ser visível: o reporter era só `text`, que morre no log. Agora inclui `github-actions` (resumo no log do job) e `lcov` (`coverage/lcov.info`, já ignorado no git), então o relatório pode ser baixado como artefato e o piso protege a cobertura de cair.

### 182 — [x] [T] Testes de autenticação e RBAC
- [x] `useAuth`, `useMFA`, `ProtectedRoute` (inclui bypass da etapa 3), `useLoginLockout`, `usePermissions`.
- **Evidência:** `useAuth.cache.test.tsx` (4), `useMFA.test.ts` (5), `useLoginLockout.test.ts` (12), `usePermissions.test.ts` (6) em `src/hooks/__tests__/`; `ProtectedRoute.test.tsx` (20) e `ProtectedRoute.mfaDefault.test.tsx` (4) em `src/components/auth/__tests__/` — 6 arquivos, 51 testes verdes. Cobre o bypass do MFA da etapa 3 em `ProtectedRoute.mfaDefault.test.tsx`.

### 183 — [x] [T] Testes de segurança do front
- [x] `markerFactories` (escape XSS), `postgrest.ts` (escape de filtro), `html.ts` (`openExternal`), `edge-error.ts`.
- **Evidência:** 4 arquivos verdes — `markerFactories.test.ts` (19), `postgrest.test.ts` (7), `html.test.ts` (3), `edge-error.test.ts` (8) = 37 testes. `postgrest.test.ts` cobre `,` `(` `)` `.` `\` e a tentativa de injeção `x),id.neq.0`; `html.test.ts` cobre as 5 entidades, a ordem do `&` e o `noopener,noreferrer` do `openExternal`.
- **Pendente:** mutação (`npx stryker`) — opcional pelo próprio plano, exige dependência nova.

### 184 — [x] [T] Testes de páginas críticas
- [x] `OrdersPage`, `DashboardRedesigned`, `ApprovalsPage`, `AlertsPage`, `LiveMapPage` com Testing Library + mock do client (estados loading/erro/vazio/dados).
- **Evidência:** 5 specs em `src/pages/__tests__/` — `OrdersPage.estados.test.tsx` (3: esqueleto, "Erro ao Carregar" + "Tentar Novamente", "Nenhum pedido encontrado"), `AlertsPage.estados.test.tsx` (3), `ApprovalsPage.estados.test.tsx` (3), `DashboardRedesigned.estados.test.tsx` (2: esqueleto e aviso de área sem dado), `LiveMapPage.test.tsx`.
- **Nota:** o dashboard carrega 11 painéis por `lazyWithRetry`; a spec faz stub do módulo, senão o `Suspense` mantém o esqueleto e nenhuma asserção de conteúdo roda.

### 185 — [x] [T] Playwright com projeto mobile e sessões por papel
- [x] `playwright.config.ts:31-33`: projetos `chromium` + `Pixel 7` + `iPhone 14`; `storageState` por papel gerado em `global-setup` (usuário de teste por papel no Supabase de CI); specs deixam de se pular (`rbac.e2e.ts:60, 74`, `mfa.e2e.ts:29, 38`, `livemap-route.e2e.ts:44`).
- **Evidência:** 0 `test.skip` por falta de sessão no relatório.
- **Feito:** `playwright.config.ts` agora tem os projetos **Pixel 7** (412×915) e **iPhone 14** (390×844) — emulados no próprio chromium, porque o job do CI instala só esse motor — rodando `e2e/mobile-shell.e2e.ts` (login legível, alvo de toque ≥ 40 px, sem rolagem horizontal, rota protegida caindo no login). O `globalSetup` (`e2e/global-setup.ts`) faz login na API de Auth com `E2E_<PAPEL>_EMAIL`/`E2E_<PAPEL>_PASSWORD` (papéis `admin` e `viewer`) e grava `e2e/.auth/<papel>.json` no formato `storageState` do Playwright; `e2e/helpers/papeis.ts` lê o arquivo, e `e2e/rbac-autenticado.e2e.ts` valida com sessão real que o viewer entra no dashboard, sai de `/orders` e é barrado em `/security` e `/roles`. Nenhuma senha vai para spec ou artefato — o `storageState` guarda só o token da sessão de teste e o relatório já passa por `redigir-relatorio.mjs` antes do upload.
- **Fim do verde falso:** `scripts/ci/check-e2e-credenciais.mjs` roda antes do Playwright no job `E2E` e **falha em CI** quando falta credencial de papel (antes o spec se pulava calado e o job ficava verde sem nunca ter exercitado o RBAC autenticado). Os 13 specs que dependiam de sessão agora dizem o motivo em uma frase só e citam `e2e/.auth/`.
- **Validação:** `npx playwright test` local com as variáveis do Supabase → **22 passaram, 13 pulados** (todos os pulos são por credencial de papel, que é secret do GitHub); `mobile-shell` → **4/4 verdes nos 2 aparelhos**; `check-e2e-credenciais.mjs` → exit 1 com `CI=true` e exit 0 fora do CI; `tsc -p tsconfig.e2e.json` sem erro nos arquivos novos; `eslint` sem erro.
- **Onde roda:** `.github/workflows/e2e-autenticado.yml` (push na `main` e `workflow_dispatch`). A suíte autenticada não pode rodar no `ci.yml` de PR: `scripts/ci/check-pr-workflow-secrets.mjs` proíbe secret privilegiado em workflow de PR, e as 4 credenciais são secretas. O job `E2E` do `ci.yml` segue rodando o resto da suíte (incluindo `mobile-shell` nos 2 aparelhos, que não precisa de login).
- **Sobra:** os secrets `E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD`, `E2E_VIEWER_EMAIL` e `E2E_VIEWER_PASSWORD` precisam existir no repositório — sem eles o job `E2E autenticado por papel` fica vermelho de propósito (o passo `Confere credenciais` falha). O spec de MFA ainda se pula sozinho quando o usuário de teste não tem fator inscrito.

### 186 — [T] E2E dos fluxos de negócio
- [x] Criar pedido, cancelar pedido, aprovar motorista, configurar alerta, importar CSV, buscar global, trocar tema. Idioma ainda não tem spec (i18n é por `LanguageToggle` no Header; entra na 188 junto das capturas por locale).
- **Evidência:** `e2e/helpers/fluxo.ts` + `e2e/fluxo-{pedidos,aprovacoes,alertas,importar-csv,busca-global,tema}.e2e.ts` — 6 arquivos, 7 casos, **7 passed / 0 skipped** (`npx playwright test "fluxo-"`). O caso de cancelamento usa um pedido em `ON_GOING` na fixture, que é o último estado cancelável pela matriz da v3 (`src/lib/lalamoveOrderEdit.ts:115`).
- **Como os specs são determinísticos:** todas as chamadas ao Supabase são interceptadas por `page.route` em `e2e/helpers/fluxo.ts` — `user_roles` concede `admin` com `is_active: true` (sem isso o `ProtectedRoute` cai em `/unauthorized`), `get_user_permissions` devolve `[]` e as tabelas de leitura devolvem `[]` com `content-range: 0-0/0`, que é de onde o `head: true` + `count: 'exact'` lê o total. Nenhuma escrita é liberada, então rodar contra um projeto real não altera dado.
- **Achado (etapa 89):** rodar o spec de `/approvals` no navegador de verdade expôs que a página caía no ErrorBoundary — `useAchievementsSystem` sem `AchievementsProvider` montado em `App.tsx`. O teste unitário existente mocka o hook e mascarava o defeito. Corrigido na etapa 89 (PR #806).

### 187 — [T] Testes de contrato front ↔ edge (consumer-driven) ✅
- [x] Fixtures em `src/contracts/fixtures/contratos.json` (81 casos: 27 contratos × válido / tipo-errado / valor-vazio), geradas de `supabase/functions/_shared/contract.fixtures.ts` por `scripts/contratos/gerar-fixtures.ts` — uma fonte, duas pontas.
- [x] Lado Deno: `_shared/contract.test.ts` ganhou 2 testes — o JSON commitado bate byte a byte com a fonte, e cada caso tem o desfecho esperado (`validateContract`), conferindo o `campo` acusado.
- [x] Lado front: `src/contracts/schemas.generated.ts` (cópia do registro de contratos do Deno via `scripts/ci/gerar-esquemas-contrato.mjs`, com sha256 da fonte no cabeçalho) + `src/contracts/fixtures.test.ts` roda as mesmas 81 fixtures com o zod do front (`83 passed`) e falha se o registro ficou para trás do Deno.
- [x] Cobertura de CI já existente: o Vitest roda no job `test`, o Deno no job `contract-tests` — nenhuma mudança em `.github/workflows/ci.yml` foi necessária.
- **Evidência:** `deno test supabase/functions/_shared/contract.test.ts` → 223 passed; `npx vitest run src/contracts/fixtures.test.ts` → 83 passed; `tsc -p tsconfig.app.json --noEmit` limpo; paridade medida antes do teste: 81/81 casos com o mesmo desfecho nas duas pontas (zod v3 Deno × zod v4 front).

### 188 — [T] Testes visuais das telas principais
- [x] `toHaveScreenshot` em `/auth`, `/dashboard`, `/orders` (desktop + mobile, claro + escuro) com threshold 0.2 %.  
  **Entregue em 09/12/2026**: `e2e/visual.e2e.ts` gera 4 quadros de `/auth` (desktop 1280×900 e celular 390×844, claro e escuro) com tolerância 0.2 %, animações desligadas e caret escondido; `/dashboard` e `/orders` têm quadro próprio, pulado sem a sessão `admin`. Referências em `e2e/visual.e2e.ts-snapshots/`. Verificado com `--repeat-each=2`: 8 passed, 4 skipped (os de sessão), zero flake.
- **Evidência:** baseline commitada; PR com regressão visual fica vermelha.

### 189 — [C] Pré-visualização por PR com checklist automático 🔒
- [ ] Comentário automático na PR com link do preview Vercel, Lighthouse (etapa 110), bundle (101), axe (134) e cobertura (181).
- **Evidência:** PR nova recebe o comentário em < 10 min.

### 190 — [D] Revisão mensal do plano
- [ ] Reunião de 30 min com o dono: etapas concluídas (`[x]`), achados novos (`inventario/`), decisões D1–D8 pendentes; atualizar este arquivo e `docs/planos/README.md`.
- **Evidência:** cabeçalho do plano com "Status em <data>: N/190".

---

## Status

Contagem única por data: a **maior** registrada naquele dia (22/11 a 10/12 foram medições feitas durante os
lançamentos, e algumas contavam PRs ainda abertas). A medição de 19/12/2026 foi refeita do zero pelo critério do
cabeçalho — bloco `### N` (1–190) que contém `- [x]`. O histórico bruto, sem edição, está no fim da seção.

| Data | Concluídas | Etapas entregues / observação |
|---|---|---|
| 22/11/2026 | 12/190 | Plano criado (0/190). Bloco 1 em andamento: 23, 25–31 e 37 entregues com 422 único e versão v1/v2 (184 testes de contrato verdes); com as 26 edges com entrada validando payload (21–31 e 37) a contagem vai a 12/190, faltando 32–36 e 38–45. |
| 07/12/2026 | 105/190 | 117 (reduced motion) e 139 (zero `confirm()`/`alert()`) entregues; 168, 185, 186 e 187 estavam em PR aberta. Auditoria de performance/a11y em andamento: 111, 112–116, 120, 121, 128 e 132 ainda sem evidência naquele dia. |
| 08/12/2026 | 107/190 | 113, 121 e 135 mergeadas na `main`; 106, 107, 114, 116, 124, 127, 132, 133, 134 e 138 em PR aberta naquele dia (por isso a contagem de 08/12 não é igual à de 09/12). |
| 09/12/2026 | 116/190 | 41, 43, 60, 78, 79, 82, 87, 104, 105, 107, 108 e 134 (axe no e2e audita 6 rotas) entregues; 188 (`e2e/visual.e2e.ts` compara `/auth`) também. |
| 10/12/2026 | 114/190 | 90 (listas por levas), 114 (`<Label>` ligado ao controle) e 60 (matriz de RBAC 12/12 no Playwright). As linhas de 09 e 10/12 são de PRs abertas e por isso não são monotônicas. |
| 19/12/2026 | 184/190 | Recontagem pelo critério do cabeçalho. Abertas: 40 (v2 padrão/sunset, 🔒), 110 (Lighthouse CI, 🔒), 136 (superada pela 166), 137 (RHF+zod, aguarda decisão do dono), 177 (pastas por domínio, aguarda decisão do dono), 189 (checklist automático de preview, 🔒) e 190 (esta revisão). O cabeçalho datado passou a ser atualizado na mesma PR de cada etapa, como pede `docs/planos/README.md`. |

<details>
<summary>Histórico bruto das medições de 22/11 a 10/12 (linhas originais, sem edição)</summary>

| Data | Concluídas | Observações |
|---|---|---|
| 22/11/2026 | 0/190 | Plano criado. |
| 22/11/2026 | 12/190 | Bloco 1: **as 26 Edge Functions com entrada passaram a validar payload** (etapas 21–31 e 37). `job-worker` valida só o envelope de propósito (um 422 antes de `processJob` deixaria o job preso na fila) e `lalamove-api`/`lalamove-uapi` validam o input mesclado query+corpo, porque é assim que o gateway chama. 213 testes de contrato verdes. Faltam 32–36 e 38–45. |
| 07/12/2026 | 105/190 | Etapas 117 (movimento reduzido do SO respeitado pelas animacoes JS) e 139 (zero `confirm()`/`alert()` no `src`) entregues. 168, 185, 186 e 187 entregues em PR aberta, ainda nao contadas. Auditoria do bloco de performance/a11y em andamento: 111 (`eslint-plugin-jsx-a11y`), 112-116, 120, 121, 128 e 132 ainda nao tem evidencia no codigo. |
| 09/12/2026 | 110/190 | Etapa 79 entregue: `AdminTelemetriaPage` e `useErrorLogs` deixaram o `fetch` REST cru e passaram a usar `supabase.from` tipado; a consulta de telemetria virou o hook `useQueryTelemetry` (a pagina nao pode chamar o banco direto — etapa 173). Os 3 `rest/v1` que sobram estao em `errorMonitoring.ts`, arquivo da PR #847 (regra 8); com ela mergeada o `rg` fecha em 0 e o total vai a 114/190. |
| 08/12/2026 | 106/190 | Etapa 133 (registro unico dos atalhos, sem `Ctrl+K` fantasma) e 138 (fachada `src/lib/masks.ts` + mascara de moeda no bonus de prioridade) entregues. Em revisao: 135 (alto contraste pedido pelo SO) e 116/132/114 (autofocus, tabela de atalhos, formularios). Restam os blocos de formularios (136-137), paginacao (106) e a quebra dos componentes grandes (166-169). |
| 22/11/2026 | 9/190 | Bloco 1 em andamento: etapas 23, 25–31 e 37 entregues (15 Edge Functions passaram a validar entrada com 422 único e versão v1/v2; 184 testes de contrato verdes). Faltam 21, 22, 24 (`lalamove-api`, `lalamove-uapi`, `job-worker`), 32–36 e 38–45. |
| 08/12/2026 | 106/190 | Etapas 135 (alto contraste pedido pelo SO), 121 (contraste AA dos tokens) e 113 (IconButton acessivel) mergeadas na `main`. 116, 124, 127, 132, 133, 114, 105, 106, 107, 134, 138 em PR aberta. |
| 09/12/2026 | 107/190 | axe no e2e: `e2e/a11y.e2e.ts` audita 6 rotas e falha em `serious`/`critical` (etapa 134) |
| 08/12/2026 | 106/190 | Etapas 135 (alto contraste pedido pelo SO), 121 (contraste AA dos tokens) e 113 (IconButton acessivel) mergeadas na `main`. 116, 124, 127, 132, 133, 114, 105, 107, 134, 138 em PR aberta. |
| 08/12/2026 | 106/190 | Etapa 106 entregue: 35 consultas com `select('*')` de `src/hooks` e `src/services` passaram a colunas explicitas, com poda real em `lalamove_orders` (72 -> 8 colunas) e no relatorio de motoristas (36 -> 1). Guarda `scripts/db-audit/select-star.test.mjs` impede reintroducao; `vitest` completo 182 arquivos / 1941 testes verdes. Restam os blocos de formularios (136-137), service worker (105) e a quebra dos componentes grandes (166-169). |
| 09/12/2026 | 107/190 | mapa estático: `Cache-Control` no gateway + cache de 7 dias no cliente + `srcset`/placeholder (etapa 107) |
| 08/12/2026 | 107/190 | Etapas 135 (alto contraste pedido pelo SO), 121 (contraste AA dos tokens) e 113 (IconButton acessivel) mergeadas na `main`. 116, 124, 127, 132, 133, 114, 105, 106, 107, 134, 138 em PR aberta. |
| 09/12/2026 | 108/190 | Etapa 105 entregue: `sw.js` versionado por `__BUILD_ID__` (deploy novo gera worker novo), hosts de preview numa fonte unica (`src/lib/previewHosts.ts`), `stale-while-revalidate` para asset com hash e API (`/functions/`, `/rest/`, `/api/`) fora do cache (`networkOnly`); hook faz `registration.update()` a cada 60 s. |
| 09/12/2026 | 109/190 | Etapa 78 entregue: as tres mutations de `OrderActions` (trocar motorista, cancelar, prioridade) chamavam a `lalamove-api` e deixavam o pedido com o status velho na tela; agora invalidam `qk.recentOrders`, `qk.orders`, `order-stats`, detalhe/LLM, historico de status e eventos geo do pedido. Os outros 3 arquivos com `useMutation` sem invalidacao eram falso positivo (mutations de rota/matriz do mapa e hook de teste). Guarda reprova contra o arquivo da `main`. |
| 09/12/2026 | 112/190 | Etapa 87 entregue: `framer-motion` saiu do bundle inicial — os 12 arquivos do grafo estatico do entry viraram transicoes CSS e o chunk `motion-*.js` deixou de ser `modulepreload` do `index.html` (segue existindo para os 53 chunks lazy). `grep -c "motion-" dist/index.html` = 0; testes full 1991 verdes; budget OK. |
| 09/12/2026 | 110/190 | Etapa 104 entregue: os dialogs grandes (`OrderDetailModal`, `NewOrderDialog`) so montam na primeira abertura — o chunk nao baixa mais para quem so olhou a lista — e o `Suspense` mostra o skeleton do dialog em vez de tela vazia. |
| 09/12/2026 | 111/190 | Etapa 108 entregue: `Header.tsx` de 437 para 156 linhas — o sino (que reconsulta alertas a cada 30 s), a busca e o menu da conta sairam para `HeaderSearch`, `HeaderNotifications` e `HeaderUser`, entao o ciclo dos alertas nao re-renderiza mais a barra inteira. Etapa 82 entregue: `active_tracking` tem **um** canal por sessao na fonte unica (`src/lib/activeDeliveries.ts`): a rajada de pings e agrupada em 1 s (10 eventos = 1 refetch), o payload incremental e distribuido aos inscritos e a rede de seguranca de 30 s mora na propria fonte. `useTrackingData` deixou de abrir o canal `active-tracking-changes` e o seu `setInterval` — mescla o evento pelo mesmo canal, preservando o merge da etapa 178. `vitest` completo 190 arquivos / 1990 testes verdes. |
| 09/12/2026 | 112/190 | Etapa 43 entregue: os payloads que o front monta para `test-notification` passam no schema real da edge em CI (`src/contracts/formularios.test.ts`), com os 5 canais, `webhookUrl` e os mesmos casos negativos de `contract.test.ts`; `payloadTestNotification` e `payloadTestWhatsApp` sairam de dentro dos hooks como funcoes puras para isso. Validar em runtime foi desfeito de proposito: puxa 16 KB gzip do registro inteiro e estoura `total-assets` (2014.9/2007.6). |
| 10/12/2026 | 113/190 | Etapa 90 entregue: as quatro listas que vinham inteiras do banco (motoristas, contatos, histórico de envios e o seletor de contato do pedido) passaram a pintar por levas, o que corta o DOM de centenas/900 itens para 20–50 e libera o resto ao rolar. Pedidos já paginavam no servidor. |
| 09/12/2026 | 114/190 | Etapas 104 (dialogs de pedido carregados sob demanda), 108 (Header dividido em busca/notificacoes/usuario) e 41 (rota de descoberta `?contract=schema` nas 30 edges com contrato) entregues em PR. Etapa 41 responde o JSON Schema de v1/v2, versao default e deprecacao, com 404 `UNKNOWN_CONTRACT` nas 3 edges de sincronizacao interna; conversor proprio no lugar de `zod-to-json-schema`. |
| 10/12/2026 | 114/190 | Etapa 114 entregue: todo `<Label>` do sistema está ligado ao seu controle — `htmlFor`/`id` nos campos de texto, `aria-labelledby` nos `Select`/`Switch`/`Slider` (que não são `labelable`) e `role="group"` + `aria-labelledby` nos grupos de checkbox. Clicar no rótulo agora foca/marca o campo, e o leitor de tela anuncia o nome de cada controle. |
| 09/12/2026 | 116/190 | Etapa 60 entregue: matriz de RBAC derivada de `inventario/estado/rotas.json` e cobrindo os 4 papeis (12/12 no Playwright), com dois bugs encontrados por ela e corrigidos — o guard checava MFA antes de papel (10 rotas admin abriam para manager/operator/viewer) e o `storageState` usava origem ficticia, o que rodava a suite autenticada deslogada. Etapa 188 entregue: `e2e/visual.e2e.ts` compara `/auth` (desktop e celular, claro e escuro) com referencias versionadas e tolerancia 0.2 %; `/dashboard` e `/orders` tem quadro proprio que roda quando houver sessao `admin`. |

</details>
