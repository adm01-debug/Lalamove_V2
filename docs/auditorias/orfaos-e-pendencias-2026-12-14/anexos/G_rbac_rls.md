# G — Autorização em 3 camadas (rota/menu × front × RLS/edges) — Lalamove V2

Data: 05/12/2026 · Somente leitura (repo `/home/user/Lalamove_V2`, sem acesso ao banco de produção).
Método: parser das 233 migrations em ordem (última versão de cada `CREATE/DROP POLICY`, `ENABLE RLS`, `GRANT/REVOKE`)
+ grafo de imports de cada página até `.from()/.rpc()/functions.invoke()` + leitura das edges com gate de papel.
Tudo que fala de **produção** é **NÃO VERIFICADO** (nenhum MCP aponta para `iecgydonctmabiijadsf`); onde a
auditoria de docs (`docs/auditorias/PENDENCIAS_DOCS_X_REALIDADE_2026-12-05.md`) traz SQL de produção, cito.

Contexto que muda a leitura de tudo abaixo:
- `has_role()` é **igualdade exata de papel** (sem hierarquia) e exige `auth.uid() = _user_id`
  (`supabase/migrations/20260712210653_6e89d2ad-…sql:1-17`). O front usa **hierarquia** (`src/lib/roles.ts:26-29`,
  `src/components/auth/ProtectedRoute.tsx:144-147`). Cada policy precisa listar os papéis um a um.
- Produção hoje tem só `admin:3` em `user_roles` (PENDENCIAS, item AI-B45, linha 1028-1029). Logo, todo defeito
  "viewer/operator/manager" abaixo é **latente**: estoura no dia em que o dono criar o primeiro usuário não-admin.
- A PR #758 (`fac956c`, 05/12/2026) fez a cadeia de migrations **aplicar do zero**. Isso tornou executáveis blocos
  que antes abortavam — ver achado 1.

---

## 1. [ALTA] 20260828000003 passou a rodar do zero e abre 7 tabelas para qualquer logado (nunca revertido)
- `supabase/migrations/20260828000003_comprehensive_rls_fix.sql:43-77`: bloco `DO` cria
  `"Authenticated full access <t>" FOR ALL TO authenticated USING (true) WITH CHECK (true)` para as tabelas da lista
  que existirem. Na cadeia, existem antes dele: `webhook_events`, `risk_rules` (20251224181603), `system_logs`
  (20251226000001), `audit_log` (20251226000002), `job_queue` (20251226000003), `auth_logs` (20251231115949),
  `feature_flags` (20260513180430).
- O bloco abortava com 42702 (variável `table_name` ambígua). O commit `fac956c` (#758) **corrigiu o nome da
  variável** (diff em `git show fac956c -- …20260828000003…`), contra o aviso explícito do revisor em
  `docs/qa/04-PLANO.md:1621` ("NÃO consertar este bloco para ele passar a rodar").
- Nenhuma migration posterior dropa `"Authenticated full access%"` (`grep -n "full access"` só acha o próprio arquivo).
  Resultado em banco recriado: as policies restritas de `audit_log` (20261126190000), `job_queue` (20261203235000),
  `risk_rules`, `webhook_events`, `feature_flags` são anuladas por OR.
- O mesmo arquivo: `:17-19` cria INSERT/UPDATE em `user_roles` `WITH CHECK (true)` (dropadas depois, ok), `:22-27`
  dá `admin` a todo usuário sem papel, `:79-83` `GRANT ALL ON ALL TABLES … TO authenticated/anon` (anon revogado em
  20260902000000:16). E `20260828000004_populate_permissions.sql:89-90` reativa **todos** os papéis revogados
  (`UPDATE user_roles SET is_active = true WHERE is_active IS NULL OR is_active = false`).
- Produção: NÃO VERIFICADO. PENDENCIAS SC-14 (linha 783-785) diz que `pg_policies` de produção tem só 2 policies
  `true` para `authenticated` (feature_flags, region_cache) → hoje ausentes em produção. O risco é em qualquer banco
  reconstruído pela cadeia (branch Supabase, `supabase start`, DR).
- Falta: migration nova que dropa `"Authenticated full access%"` em `pg_policies` + neutralizar `:22-27` e
  `20260828000004:89-90` (DDL → dono).

## 2. [ALTA] Cadeia revoga EXECUTE de `has_role/has_permission/is_aal2` de `authenticated`; policies dependem; produção diverge
- `supabase/migrations/20260715164406_77606d9a-…sql:6-8` revoga `has_role`, `has_permission`, `is_aal2` de
  `authenticated`; nenhuma migration posterior re-concede (grep `grant.*has_role` só acha 20260712210653:41 e
  20260712210839:3, anteriores).
- ~200 das 244 policies vigentes chamam `has_role(...)` como invoker → num banco recriado pela cadeia, toda leitura
  de `authenticated` nessas tabelas falha com "permission denied for function has_role".
- Produção diverge: `20261203190000_user_roles_gestao_com_mfa.sql:8-12` registra (pg_proc, 03/12) que `has_role`
  **tem** EXECUTE para authenticated e `is_aal2` não. Já `supabase/functions/_shared/auth.ts:44-46` assume que
  `has_role` foi revogado. O código acredita em duas realidades.
- Consequência direta em produção: as 3 policies `"MFA admins can insert/update/delete roles"`
  (`20260712202439_…sql:17-31`) chamam `is_aal2()` revogado → qualquer escrita direta em `user_roles` dá erro de
  permissão (por isso a Etapa 014 criou RPCs). São policies mortas.
- Falta: decidir a fonte da verdade (re-grant de `has_role` a authenticated por migration, ou trocar as policies) e
  dropar as 3 policies `is_aal2`.

## 3. [ALTA] MFA só existe no front: RLS das tabelas sensíveis aceita admin sem segundo fator
Rotas com `requireMFA` (`src/App.tsx:159-165,176,194-201,208,210`) protegem só a tela. Nas tabelas, a única
exigência de `aal2` está nas RPCs de papel (`20261203190000:59-62,92-95,135-138`). Policies vigentes:
| tabela | policy (última versão) | problema |
|---|---|---|
| `ip_whitelist` | `"Admins can manage IP whitelist" FOR ALL USING has_role(admin)` 20251231115949:290; `"Managers can view IP whitelist"` :293 | sem aal2; manager lê, mas a rota é admin (App.tsx:162) |
| `geo_blocks` | I/U/D admin 20260108144121:220-228 | sem aal2; **sem SELECT na cadeia** (ver achado 15) |
| `permissions` / `role_permissions` | I/U/D admin 20260108144121:297-335 + `"Admins can manage role_permissions" FOR ALL` 20251231115949:272 | sem aal2; manager lê a matriz (20260712202918:3,10) |
| `password_reset_requests` | SELECT admin **ou manager** 20251231131206:25; UPDATE admin :33; INSERT com subquery em `auth.users` 20260315151153:26 | rota é admin (App.tsx:165); manager lê e-mails; o INSERT depende de SELECT em auth.users que authenticated não tem |
| `messaging_settings`, `notification_routes`, `message_templates`, `notification_optouts` | `FOR ALL` admin 20261126120000:206,223,240; 20261123200000:27 | sem aal2 (rota /settings/messaging exige MFA, App.tsx:201) |
| `geo_settings/defaults/price_list/budget` | `%_admin_all FOR ALL` admin + `%_read_authenticated` `auth.role()='authenticated'` 20261122130100:569-574 | sem aal2; **qualquer logado, mesmo sem papel**, lê orçamento e tabela de preço |
| `lalamove_webhook_config`, `mcp_diagnostics_grants`, `feature_flags` | admin `FOR ALL` 20261122120100:82; 20260813125422:16; 20260513180430:20 | sem aal2 |
| `audit_log` | `audit_log_insert … WITH CHECK (user_id = auth.uid())` 20261126190000:34 | qualquer logado forja auditoria (já catalogado QA-017) |
Admin com senha vazada e sem 2º fator altera tudo isso via PostgREST.

## 4. [ALTA] Botões que mostram "sucesso" e não gravam (RLS nega, código não detecta)
Padrão: `.update()/.delete()` sem `.select()`; PostgREST devolve 204 com 0 linhas, sem erro; o front dá toast verde.
| tela (papel da rota) | ação | código | RLS que nega |
|---|---|---|---|
| `/drivers` (operator, App.tsx:181) | Aprovar / Bloquear | `src/hooks/useDrivers.ts:228-249` → toast `:371,:388` | `drivers` UPDATE só admin/manager `20260108144121:209` |
| `/incidents` (operator, App.tsx:183) | Excluir incidente | `src/hooks/useIncidents.ts:211-218` → toast `:343`; botão `src/pages/IncidentsPage.tsx:183,221` | DELETE só admin `20260108144121:181` (manager também falha) |
| `/webhooks` (manager, App.tsx:196) | Remover webhook | `src/hooks/useWebhookEvents.ts:135-141`; toast `src/pages/WebhooksPage.tsx:93-94` | DELETE só admin `20260108144121:412` |
| `/alert-configurations` (manager, App.tsx:187) | Excluir configuração | `src/hooks/useAlertConfigurations.ts:126-133`; toast `:200`; botão `src/pages/alert-configurations/AlertConfigCard.tsx:194` | DELETE só admin `20260108144121:34` |
| `/risk-rules` (manager, App.tsx:194) | Remover regra | `src/hooks/useRiskRules.ts:84-90`; toast `src/pages/RiskRulesPage.tsx:102-103` | DELETE só admin `20260108144121:320` |
Também (com erro visível, não silencioso): `/incidents` Resolver para operator (`useIncidents.ts:234-244` usa
`.single()` → PGRST116; UPDATE só admin/manager `20260108144121:177`).

## 5. [ALTA] `/job-queue` (manager) não funciona para ninguém além de leitura de admin
- Rota manager (`src/App.tsx:174`, menu `sidebar-config.ts:105`), mas `job_queue` SELECT só admin
  (`20261122120200_job_queue_system.sql:165-166`) → manager vê fila vazia.
- "Reprocessar" chama `mark_job_failed` (`src/hooks/useJobQueue.ts:206`), revogado de authenticated em
  `20261122120200:173`, sem re-grant posterior → falha para **todos**, inclusive admin. O comentário
  `useJobQueue.ts:194-199` afirma que a RPC resolve o problema da policy — falso pela cadeia.
- `useAddJob` faz INSERT direto (`useJobQueue.ts:176-180`); não existe policy de INSERT para authenticated (só
  `service_role` `:163`).

## 6. [MÉDIA] Viewer: rotas liberadas cujo dado/edge nega viewer (tela vazia ou botão que sempre falha)
- Mapa: `get-mapbox-token` `MAP_ROLES = ["admin","manager","operator"]` (`supabase/functions/get-mapbox-token/index.ts:16`),
  mas `/`, `/dashboard`, `/live-map`, `/heatmap` são viewer (`src/App.tsx:155,156,189,192`; `HeatmapPage.tsx:20`,
  `LiveMap.tsx:14`). Viewer nunca vê mapa.
- `/notification-history` (viewer, App.tsx:188) lê `alerts_sent` (`src/hooks/useNotificationHistory.ts:136,217`;
  SELECT admin/manager/operator `20260109203903:24`) e `notification_messages` (`:107,216`; SELECT
  operator/manager/admin `20261125120000:127`) → vazio para viewer.
- Dashboard (viewer) exibe Aprovar/Rejeitar (`src/pages/DashboardRedesigned.tsx:224-228,435-439`); viewer e operator
  não têm UPDATE em `driver_approval_queue` (`20260108144121:145`) → `useApprovalActions.ts:28-34` traduz 0 linhas em
  "já decidida por outro gestor" (mensagem errada). Dispensar/marcar lido alertas (`useActiveAlerts.ts:73,106,132`)
  é no-op silencioso para viewer (UPDATE alerts admin/manager/operator `20260108144121:46`).

## 7. [MÉDIA] `/settings/uapi` e `/settings/lalamove` são manager, mas as ações principais exigem admin
- Rotas manager+MFA (`src/App.tsx:198-199`; menu `sidebar-config.ts:80,83`).
- `lalamove-uapi`: `set-token` admin+MFA (`supabase/functions/lalamove-uapi/index.ts:820-826`), `token-status` admin
  (`:874-876`), `v3-keys-status` admin (`:899-901`). O próprio comentário `:769-771` diz "admin, que é quem acessa
  /settings/uapi" — contradiz App.tsx:198.
- Telas: `UAPISettingsPage.tsx:20,31,212` (Atualizar token) e `LalamoveSettingsPage.tsx:32` (`useV3KeysStatus`) →
  manager sempre recebe 403.

## 8. [MÉDIA] `has_role` usado de forma inconsistente (papel exato × hierarquia × sem papel)
- Policies que esquecem papel por causa da igualdade exata: `webhook_events` SELECT admin/manager/**viewer** sem
  operator (`20260712202552:13`); `alert_configurations` SELECT admin/manager + viewer sem operator
  (`20260306010037:99`, `20260315222201:67`); `driver_locations` sem viewer (`20260306010037:115,125`);
  `alerts_sent`, `lalamove_stops`, `notification_messages`, `lalamove_uapi_snapshot` sem viewer.
- Policies que **não checam papel**: `auth.role() = 'authenticated'` em `tracking_events`
  (`20260513180659:44,48`, `20260516114956:33`, partições `20260711185133:1-9`), `order_geo_events`
  (`20261122130100:583`), `geo_*` (`:571`). Usuário logado **sem nenhuma linha em user_roles** lê GPS e orçamento.
- `feature_flags` checa papel por subquery direta em `user_roles` sem `expires_at` (`20260513180430:20`).
- `get_current_user_role()` (`20260828000003:30-37`) devolve papel arbitrário (`LIMIT 1`) e não tem chamador.

## 9. [MÉDIA] Gate de papel das edges diverge do banco
- `supabase/functions/_shared/auth.ts:198-199` aceita `app_metadata.role` antes de consultar `user_roles` → papel
  revogado no painel continua valendo se o claim existir.
- `_shared/auth.ts:229-233` consulta `user_roles` só com `is_active = true`, **sem `expires_at`** → papel temporário
  vencido continua passando em `lalamove-api`, `lalamove-uapi`, `geo-gateway`, `external-*`, `route-analyzer`,
  `get-mapbox-token`, `rotate-tokens`. `geo-admin/index.ts:84-93`, `route-analyzer/gate.ts:93-104` e
  `simulate-driver-movement/index.ts:84-93` filtram `expires_at` corretamente (3 implementações).
- `_shared/auth.ts:213-224`: quando `getUser()` e `getClaims()` falham, segue com o `sub` do payload decodificado sem
  assinatura (`if (claimsResult.error && typeof decoded.sub !== "string")` só barra sub não-string). Hoje só é seguro
  porque todas essas edges ficam com `verify_jwt` padrão (true) — `supabase/config.toml` só desliga em
  `mcp-query`, `lalamove-webhook`, `llm-wh`, `telemetry-csp-report`, que não usam este helper. Deploy com
  `--no-verify-jwt`: NÃO VERIFICADO.

## 10. [MÉDIA] RLS mais aberta que a tela: viewer (ou logado sem papel) escreve via API
- `tracking_events` INSERT `WITH CHECK (auth.role() = 'authenticated')` (`20260513180659:48`) — qualquer logado
  injeta pontos de GPS que aparecem em trilhas/histórico (`useTrackingTrails.ts:37`, `useTrackingHistory.ts:36`).
- `auth_logs` INSERT para qualquer papel sem amarrar `user_id` (`20260108144121:73`) → forja log de login de outro
  usuário (lido por `useAuthLogs.ts:26` na Central de Segurança).
- `rate_limit_logs` INSERT idem (`20260108144200:81`).
- `system_logs`: INSERT `WITH CHECK (true)` sem `TO` e SELECT para qualquer logado (`20251226000001:20-23`).
- `region_cache` INSERT por qualquer logado (`20260713110625:4`).

## 11. [MÉDIA] Permissões granulares existem no banco e quase não são aplicadas
- 45 nomes semeados em 3 migrations (`20251231115949:328-374`, `20260828000004:7-43`, `20261123190002:17-20`), com
  sinônimos conflitantes (`users.edit`×`users.update`, `settings.edit`×`settings.update`, `drivers.blacklist`×`drivers.block`).
- Uso real: 3 nomes no front via `PermissionGate` (`security.manage` `IPWhitelistPage.tsx:139`; `security.view`
  `RateLimitDashboardPage.tsx:147`; `users.roles` `RolesPage.tsx:177`, `PermissionsPage.tsx:165`) e 1 em RLS
  (`maps.usage.read`, `20261123190002:37-43`). Os outros 41 (inclusive `maps.settings.write`, cuja tela usa
  `isAdmin()` em `MapsSettingsPage.tsx:158`) não são lidos por nada. `ProtectedRoute.requiredPermission`
  (`ProtectedRoute.tsx:12`) nunca é passado em `App.tsx`.
- `/permissions` grava `role_permissions` (`PermissionsPage.tsx:121-122`): para 41 dos 45 itens a mudança não tem
  efeito; e desmarcar `users.roles` do admin tranca `/roles` e `/permissions` para todos (o próprio gate usa a matriz).

## 12. [BAIXA] Menu mostra itens que a rota recusa
`/risk-rules` (rota manager+MFA, `App.tsx:194`) e `/settings` (rota manager, `App.tsx:204`) aparecem sem
`requiredRole` em `sidebar-config.ts:101,113`, `MobileSidebar.tsx:120,128`, `MobileBottomNav.tsx:84` e na paleta
(`useCommandPaletteSearch.ts:180`) → viewer/operator clica e cai em `/unauthorized`.

## 13. [BAIXA] Código morto de autorização
`usePermissions.assignRole/revokeRole` (`src/hooks/usePermissions.ts:131-176,199-200`) escrevem direto em
`user_roles`, sem consumidor; `PermissionGate` props `role/roles` (exato, sem hierarquia) sem uso;
`get_current_user_role()`; policies `is_aal2` de `user_roles` (achado 2).

## 14. [BAIXA] Edges com gate diferente do declarado/da tela
`rotate-tokens/index.ts:95-100`: comentário "continua obrigada a ser admin com MFA", mas `requireAdmin(req, …)` sem
`{ requireMfa: true }`. `external-companies/index.ts:62` aceita operator; a tela `/external-data` é manager+MFA
(`App.tsx:208`). `route-analyzer/index.ts:67` aceita operator, `gate.ts:93-96` só admin/manager, e o front esconde de
operator (`AIRouteChatbot.tsx:118`).

## 15. [BAIXA] `geo_blocks` sem policy de SELECT na cadeia
`20251226015000_create_geo_blocks.sql:33-40` cria a tabela e dropa policies; `20260108144121:220-228` recria só
I/U/D. Em banco recriado, `/geo-blocking` lista vazio até para admin. Produção tem 5 policies (PENDENCIAS QA-041,
linha 47-48). Tela de qualquer forma não é aplicada (QA-143).

## 16. [BAIXA] Policy órfã `TO anon USING (true)` em `alert_configurations`
`20260828000001_seed_fix_rls.sql:111` nunca foi dropada (`20261122150000` só tirou o INSERT). Hoje inerte só porque
`20260902000000:16` revogou os GRANTs de tabela de anon. A tabela tem telefones, e-mails e URL n8n.

## 17. [BAIXA · candidato_descomissionamento] Bitrix24 sem checagem de papel nas edges
`bitrix24-sync` e `bitrix24-process-queue` não chamam `requireRole` nem leem `user_roles` (grep vazio); só
`verify_jwt` (`config.toml:78-79`). Qualquer logado (viewer ou sem papel) dispara OAuth/sync; a tela é manager
(`App.tsx:197`). Dono decidiu em 28/11/2026 tirar o Bitrix24 do ecossistema — não investir em hardening.

---

## Matriz resumida tela × escrita × RLS (só divergências)
| Rota | Papel rota | Escrita/edge | Papel que a RLS/edge aceita |
|---|---|---|---|
| /drivers | operator | drivers UPDATE | admin, manager |
| /incidents | operator | driver_incidents UPDATE/DELETE | admin+manager / admin |
| /webhooks | manager | webhook_events DELETE | admin |
| /alert-configurations | manager | alert_configurations DELETE | admin |
| /risk-rules | manager | risk_rules DELETE | admin |
| /job-queue | manager | job_queue SELECT / mark_job_failed | admin / ninguém |
| /settings/uapi, /settings/lalamove | manager | lalamove-uapi set-token/token-status/v3-keys-status | admin |
| /, /live-map, /heatmap | viewer | get-mapbox-token | admin, manager, operator |
| /notification-history | viewer | alerts_sent, notification_messages SELECT | admin, manager, operator |
| / (dashboard) | viewer | driver_approval_queue UPDATE, alerts UPDATE | manager+ / operator+ |
| /ip-whitelist | admin+MFA | ip_whitelist SELECT | admin, **manager** (sem MFA) |
| /password-reset-approvals | admin+MFA | password_reset_requests SELECT | admin, **manager** |
| /external-data | manager+MFA | external-companies | admin, manager, **operator** |

## Itens que já constavam na auditoria de docs
- QA-017 "audit_log aberto: leitura sem papel e escrita por authenticated" (achado 3, linha da tabela audit_log).
- QA-041 "geo_blocks sem migration de criação no repo (banco descartável quebra)" (achado 15).
- QA-143 "IP Whitelist e Bloqueio Geográfico são telas de segurança que nenhum código aplica (A-058)" (contexto 3/15).
- AT-12 "Gate de cobertura na CI e testes negativos de RLS" — nenhum dos achados acima seria pego hoje: não há suíte
  SQL de RLS negativa.
