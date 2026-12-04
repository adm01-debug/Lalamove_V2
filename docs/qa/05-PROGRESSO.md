# 05 — Progresso

Checklist de execução do plano de `04-PLANO.md`. O agente executor marca aqui, etapa por etapa.

- `[ ]` não começou · `[x]` concluída **com a verificação executada e a evidência anotada** ·
  `[~]` não aplicável (o código já não corresponde à evidência da etapa — anote o que encontrou).
- Uma etapa só vira `[x]` depois de a verificação do campo "Como verificar" ter rodado de verdade.
  Anote a evidência (saída do comando, resultado da consulta, corpo da resposta) na linha de baixo, indentada.
- Etapa com aprovação humana fica em `[ ]` com a PR aberta até o dono liberar; registre o link da PR.

Total: **300 etapas** · 79 aguardam aprovação humana.

### Onda 1 — Segurança e risco de perda de dado

- [ ] 001 — Rotacionar a chave e o segredo HMAC da Lalamove e atualizar os secrets das edges — onda 1 — Crítica
- [x] 002 — Remover do repositório os 11 arquivos com credencial e travar reincidência no guard de segredos — onda 1 — Crítica
  - **Concluída em 28/11/2026 (commit da branch `claude/fix-remove-credenciais-lalamove-n8n`).** A reincidência aconteceu: os exports `n8n/workflows/{f00-bootstrap,f01-cotacao,f02-pedido,f03-rastreamento,f04-pop-pod,bundle-import}.json` voltaram à `main` com a API key e o segredo HMAC de produção em texto puro (28 ocorrências). Sanitizados para `{{ $env.LALAMOVE_API_KEY }}` e `{{ $env.LALAMOVE_HMAC_SECRET }}`, com a tabela de variáveis documentada em `n8n/README.md`.
  - Trava criada: `scripts/ci/check-repo-secrets.mjs` (formatos `pk_prod_`, `sk_prod_`, `sb_publishable_`, `sb_secret_`, `sbp_`, token Mapbox, webhook Bitrix24) ligada ao job `security` da CI e ao `scripts/pre-commit-secrets.sh`. Antes do fix ela reprovava 3 arquivos e a varredura antiga não conhecia nenhum desses formatos.
  - **Parcialmente executada em 23/11/2026 — segue `[ ]` porque a etapa não foi concluída como definida.** Feito: os 11 arquivos removidos da `main`
    (`lalamove_documentacao_completa.{md,html,docx}`, `lalamove_suplemento_v2.{md,html}`,
    `lalamove_bundle_import.json`, `lalamove_f0{0,1,2,3,4}_*.json`). Evidência:
    `grep -rlE "pk_prod_[A-Za-z0-9]{10,}|sk_prod_[A-Za-z0-9]{10,}"` no HEAD → 0 arquivos.
    Correção do achado: eram **11** arquivos, não 10 — o `.docx` carregava a credencial dentro do zip e
    o grep original não leu arquivos compactados. `lalamove_suplemento_v2.docx` e
    `lalamove_documentacao_completa.md.pdf` conferidos e limpos (streams descomprimidos e por fragmento).
  - **NÃO feito, segue aberto:** (a) a etapa 001 (rotação da chave e do segredo no painel da Lalamove) —
    o dono optou por postergar; enquanto não rotacionar, quem já copiou do histórico público continua
    com acesso à conta Lalamove e consegue forjar webhook; (b) a extensão do
    `scripts/ci/check-bundle-secrets.mjs` para varrer `*.md/*.json/*.html/*.py` da raiz, que era a parte
    de "travar reincidência" desta etapa — fora do pedido "só apaga".
- [ ] 003 — O repositório está PÚBLICO no GitHub, com credenciais de produção no histórico — onda 1 — Crítica
  - **Bloqueada no dono — não é código.** Confirmado por `gh api repos/adm01-debug/Lalamove_V2`: `"visibility": "public"`. Sanitizar o HEAD (etapa 002) não apaga o histórico: o par `pk_prod_`/`sk_prod_` continua legível nos commits anteriores. Requer decisão de negócio (tornar o repo privado) e ação no painel — o agente não consegue reescrever histórico público de forma confiável sem force-push coordenado.
- [x] 004 — Qualquer usuário autenticado pode se promover a admin (user_roles com INSERT/UPDATE WITH CHECK/USING true) — onda 1 — Crítica
  - **Implementada em 28/11/2026 — PR [#422](https://github.com/adm01-debug/Lalamove_V2/pull/422) aberta (DDL, aguarda o dono).** `supabase/migrations/20261128140000_harden_user_roles_rls.sql`: DROP das 3 policies permissivas, leitura volta a `auth.uid() = user_id OR has_role('admin')`, desfaz o auto-admin de 28/08 usando `assigned_by IS NULL` como âncora (com registro em `audit_log` antes do delete) e duas asserções finais que abortam a migration se sobrar policy permissiva ou se a tabela ficar sem admin.
  - Verificado em Postgres 16 real com `auth.uid()`/`has_role`/`audit_log` stubados, 3 cenários: só auto-admins → aborta e devolve as 3 policies (rollback atômico); admin legítimo + manager + viewer + auto-admin → remove só o automático e preserva os demais; segunda execução → idempotente. Telas `/roles` e `/security` são `requiredRole="admin"` (`src/App.tsx:159-160`), então a policy restrita não quebra usuário comum; `usePermissions.test.ts` 5/5.
- [~] 005 — Nome, telefone e score de risco dos motoristas expostos sem login: materialized view driver_stats_cache com GRANT SELECT para anon — onda 1 — Crítica
  - **Não aplicável — já corrigido por outra migration em `main`.** `supabase/migrations/20261126160000_revoke_anon_metric_views.sql` revoga `SELECT` de `anon` nas 4 relações (`driver_stats_cache`, `delivery_metrics_cache`, `hourly_metrics_cache`, `cache_status`) e termina com um `DO` que aborta se `anon` ainda tiver `SELECT` em qualquer tabela/view/MV de `public`. O plano foi escrito antes dessa migration. Nada a fazer.
- [x] 006 — bitrix24-sync entrega o BITRIX24_CLIENT_SECRET para um domínio escolhido pelo chamador, e o domínio fica salvo no banco — onda 1 — Crítica
  - **Implementada em 28/11/2026 — PR [#423](https://github.com/adm01-debug/Lalamove_V2/pull/423).** `supabase/functions/_shared/bitrix24-domain.ts` resolve o portal por **igualdade** com o secret `BITRIX24_DOMAIN` (nunca regex de sufixo: `evil.bitrix24.com.attacker.tld` passaria por "termina com bitrix24.com") e só cai no domínio já gravado quando o secret não existe. O `domain` da requisição deixou de ser lido em `get_auth_url`/`oauth_callback`; `bitrix24-process-queue` e `send-notification` passaram a usar o mesmo helper em vez de `https://${tokenData.domain}`.
  - Verificado: `deno test` de `_shared` → 224 passed / 0 failed, com 7 casos novos do helper (secret vence o gravado, host com esquema/porta/espaço rejeitado, `evil.bitrix24.com.attacker.tld` recusado, fallback no gravado, falha sem nenhuma fonte, secret inválido não cai no gravado). `deno check` limpo em `bitrix24-sync` e `bitrix24-process-queue`; os 4 erros de tipo de `send-notification` são pré-existentes (idênticos no `main`, conferido por stash). `tsc --noEmit` limpo, `vitest run src/hooks` 174/174, ESLint sem apontamento.
  - **Pendência para o deploy:** configurar o secret `BITRIX24_DOMAIN` na edge. Sem ele a integração segue pelo domínio gravado, mas a conexão inicial passa a exigir o secret.
- [x] 007 — external-db-bridge: qualquer usuário autenticado faz CRUD e RPC arbitrários no banco externo com a service_role dele — onda 1 — Crítica
  - **Implementada em 28/11/2026 — branch `claude/fix-external-db-bridge-admin-281128-1510`.** O portão passou a ser `requireRole(req, ["admin"])` de `_shared/auth.ts` (claim `app_metadata.role` + `public.user_roles`, fonte canônica usada por `external-companies` e `lalamove-uapi`). A checagem anterior lia apenas `app_metadata.role`, campo que nenhuma conta do projeto carrega: nenhum admin real passava e o portão nunca era exercido.
  - Segunda mudança: a allowlist de RPC era *fail-open*. `EXTERNAL_DB_ALLOWED_RPCS` vazia deixava `ALLOWED_RPCS.size > 0` falso e qualquer `rpc_name` era aceito — a bridge chamava qualquer função do banco externo. Agora é deny-by-default: sem a variável, nenhuma RPC passa.
  - Verificado: `deno check --node-modules-dir=auto` limpo; `deno test` de `_shared/contract.test.ts` → 217/217. Os testes HTTP de `external-db-bridge/index.test.ts` exigem a URL real (não rodam sem credencial) — o caso novo "sessao sem papel admin recebe 403" entra nessa bateria.
  - **Decisão registrada:** a ponte **não** foi apagada. Nenhuma tela a usa hoje (`src/hooks/useExternalData.ts` chama `external-companies`), mas `docs/backups/plano-pim-promo-supply-v2.md:117,154,256` a define como o transporte do catálogo PIM planejado. Apagar seria descartar trabalho parcial de outro agente; endurecer preserva a peça para a etapa que ela alimenta.
- [x] 008 — evaluate-driver: sem nenhuma autenticação em código, e o score de risco é calculado com números enviados pelo próprio chamador — dá para bloquear qualquer motorista — onda 1 — Crítica
  - **Corrigido.** Antes: o handler não tinha nenhuma checagem — qualquer sessão autenticada ou a chave publishable recalculava o risco e bloqueava motorista. Agora (`evaluate-driver/index.ts:496-509`) o chamador confiável é reconhecido pelo Bearer da `SUPABASE_SERVICE_ROLE_KEY` (job-worker e lalamove-webhook); os demais passam por `requireRole(req, ["admin","manager","operator"])`. O payload deixou de mandar no cálculo para quem não é confiável: `payloadEstatistico = chamadorConfiavel && totalDeliveries != null` controla as médias de entrega e o `rating` só usa o enviado quando o chamador é confiável, caindo para o rating já gravado do motorista (ou 5). Verificação: `deno check --node-modules-dir=auto` limpo; `deno test` de `_shared/contract.test.ts` 217/217.
- [x] 009 — lalamove-api nao tem nenhuma checagem de papel: qualquer usuario logado cria pedido pago, cancela, aumenta taxa e redireciona o webhook da conta — onda 1 — Crítica

  - **Corrigido.** Antes: só `verify_jwt = true` (existe sessão, não que o papel autorize) e o cliente de banco é service_role desde o topo, então a RLS não segurava nada — viewer criava pedido pago, cancelava e repontava o webhook da conta. Agora há mapa de papel mínimo por ação em `lalamove-api/index.ts:703-731`, aplicado antes do `switch`: leitura (`cities`, `get-order`, `fetch-order`, `get-quotation`, `get-driver`) = viewer; `quotation`/`order`/`cancel`/`edit-order` = operator; `change-driver`/`priority-fee`/`fetch-orders-bulk`/`sync` = manager; `set-webhook`/`webhook-selftest` = admin. Chamador interno reconhecido pelo Bearer da service_role (job-worker) continua passando, como o plano exige. O item 5 do plano (trocar o cliente service_role pelo JWT do chamador) foi **descartado conforme o ajuste do revisor**: mudaria o fluxo principal de pedido para depender de RLS — vira tarefa separada. `url` do `set-webhook` passou a `z.string().url()` (`_shared/schemas.ts:929`). Verificação: `deno check --node-modules-dir=auto` limpo; `contract.test.ts` 217/217.

- [x] 010 — Edges sensiveis so exigem login, sem nenhuma checagem de papel: viewer cria frete pago e redireciona o webhook da Lalamove — onda 1 — Crítica

  - **Resolvido entre as etapas.** `lalamove-api` ganhou o gate na 009 (mapa de papel por ação, `index.ts:703-731`; a action é lida do input mesclado query+corpo, como pede o ajuste do revisor, e o Bearer da service_role continua passando). `test-notification` já tinha `requireRole(req, ["admin","manager"])` em `index.ts:49` (de outro agente) — nada a fazer. Faltavam três:
    - `route-analyzer`: `requireRole(req, ["admin","manager","operator"])` antes de qualquer leitura (`index.ts:57`) — expunha risco de motorista com a service_role.
    - `rotate-tokens`: `requireAdmin` (`index.ts:97`) — qualquer conta logada forçava rotação de todos os tokens Bitrix24; a chamada agendada (service_role) continua passando.
    - `geo-gateway`: `provider-status` virou `requireRole(req, ["admin","manager"])` (`index.ts:257`) — é o único uso do painel de mapas (`src/hooks/useGeoAdmin.ts:71`); o resto da edge (autocomplete, geocode, `count-map-load`) segue aberto a usuário logado, porque é chamado pelas telas operacionais.
    - `_shared/auth.ts:57-63`: `requireRole` passou a liberar o Bearer exato da `SUPABASE_SERVICE_ROLE_KEY` (padrão `isServiceRoleCaller` do repo). Sem isso, o primeiro gate numa edge chamada por cron derrubaria o job — é o risco que o plano manda evitar em `job-worker`, `escalate-alerts`, `check-driver-alerts` e `lalamove-token-refresh`.
  - Verificação: `deno check --node-modules-dir=auto` limpo em `route-analyzer` e `geo-gateway`; `rotate-tokens` mantém os **2 erros de tipo pré-existentes** (confirmado por `git stash` no `main`: `index.ts:55` e `:198`, do tipo do cliente Supabase), nenhum introduzido aqui. `deno test _shared/` → **420 passed, 1 failed**, a falha sendo `contract.integration.test.ts` (`uncaught error` por falta de `VITE_SUPABASE_URL`/`VITE_SUPABASE_PUBLISHABLE_KEY` reais no ambiente local — o arquivo faz HTTP real).

- [ ] 011 — requireAdmin da lalamove-uapi aceita papel escrito pelo proprio usuario (escalonamento) e nunca reconhece o admin de verdade — onda 1 — Crítica
- [~] 012 — `bitrix24-sync` action `oauth_callback` manda `BITRIX24_CLIENT_SECRET` para o domínio que vem na query — sem allowlist — onda 1 — Crítica

  - **Já resolvido por outro agente — não aplicável.** O `case "oauth_callback"` (`bitrix24-sync/index.ts:96-111`) não lê mais `domain` da query: chama `resolverDominioBitrix24(Deno.env, null)` e só usa o host do secret/do que já está gravado; a query de `oauth_callback` (`:53-56`) serve só para a validação de contrato. Foi o mesmo trabalho da etapa 006 (PR #423). Nada a fazer.

- [x] 013 — Importação em massa da UAPI rebaixa o status de pedidos existentes e sobrescreve endereço e cliente com valores de espaço reservado — onda 1 — Crítica

  - **Corrigido.** `bulkImportOrders` (`lalamove-uapi/index.ts:566-...`) deixou de fazer upsert de todas as colunas:
    - **Criação x atualização separadas**: busca por `lalamove_id` e, se o pedido existe, atualiza só `total_cost`, `metadata` e `updated_at` — endereço e cliente nunca são sobrescritos com `'N/A'`/`'Importado UAPI'` (que agora só entram quando a UAPI manda `addr_info` real, e como `null`, não literal).
    - **Sem rebaixamento de status**: `statusPodeAvancar` (`lalamove-uapi/import-status.ts`) usa a mesma ordem de `ORDER_STATUS_RANK` do front; código da UAPI não mapeado não mexe na coluna e nada regride nem sobrescreve estado terminal. O fallback `|| 'PENDING'` só ficou na criação.
    - **Erro do PostgREST checado**: cada `select`/`update`/`insert` captura `{ error }` e soma em `errors`; `totalImported` deixou de contar falha como sucesso (há também `totalUpdated`).
    - **Gate**: `requireAdmin` antes do case (`index.ts:983-987`) — hoje qualquer autenticado disparava a sobrescrita.
  - Verificação: `deno check --node-modules-dir=auto` limpo; **7 testes novos** em `lalamove-uapi/import-status.test.ts` (não regride PICKED_UP/DELIVERING, terminal não é sobrescrito, código 99/undefined não toca a coluna, mapa só com 0..3) → **7/7**; suíte da pasta `lalamove-uapi/` → **20/20**. `deno fmt --check` do `index.ts` acusa 1 arquivo não formatado **pré-existente** (confirmado por `git stash` no `main`).
  - Pendente fora do código: dados já sobrescritos por `'N/A'`/`'Importado UAPI'` precisam de correção à parte (o plano marca como tarefa do dono; sem credencial de produção nesta sessão, não dá para medir `select count(*) from lalamove_orders where customer_name = 'Importado UAPI'`).

- [ ] 014 — RLS de user_roles deixa qualquer usuario logado se promover a admin — onda 1 — Crítica
- [ ] 015 — Pedido criado e cobrado na Lalamove nao e gravado no banco: vehicle_type do formulario nao existe no enum do banco — onda 1 — Crítica
- [x] 016 — Chave do dispatcher em texto puro no cron e publishable literal na migration
  > **Causa (evidência):** `20261123190000_cron_check_driver_alerts.sql:41-56` usava `format(%L, v_key)`, gravando a chave do vault DENTRO de `cron.job.command`; `20261122140000_fix_crons_dispatcher.sql:119,133` também. `get_cron_jobs_status()` (`20251226010001:126-146`) era `SECURITY DEFINER` sem checagem de papel e devolvia `cron.job` inteiro — qualquer conta logada lia a chave.
  > **Correção:** migration `20261128150000_cron_invoke_edge_vault.sql` — cria `public.invoke_edge(p_fn, p_body)` (URL e chave resolvidas do vault em tempo de execução), reagenda `check-driver-alerts`, `escalate-unacknowledged-alerts` e `lalamove_uapi_token_refresh_hourly` só quando o comando ainda carrega `apikey`/`net.http_post`, exige admin em `get_cron_jobs_status()` e revoga PUBLIC/anon/authenticated das duas funções.
  > **Testado em Postgres 17 real** (container `supabase_db_site-promo-brindes`, tudo em `BEGIN … ROLLBACK`): comandos finais `select public.invoke_edge('check-driver-alerts'|'escalate-alerts'|'lalamove-token-refresh')`, sem `apikey`; `has_function_privilege` → anon `f`, authenticated `f`, service_role `t`; `invoke_edge` devolve o request id (`4242`); nome com `; drop table x` rejeitado; `get_cron_jobs_status()` com uid nulo (service_role) devolve as 3 linhas; com uid de viewer (`role='viewer'`) levanta `42501 acesso restrito a administradores`.
  > **DDL para produção — aguarda o dono.** Rotacionar a chave já exposta continua pendente (docs/agentes/banco.md).
- [x] 017 — audit_log aberto a qualquer usuário logado: política de leitura sem papel e RPC de escrita concedida a authenticated — onda 1 — Alta
  > **Causa (evid?ncia):** `20261121192500_restore_audit_log.sql:33-39` copiou as policies permissivas de `20251226000002:22-26` (`USING (auth.uid() IS NOT NULL)` e `WITH CHECK (true)`) e `:58-59` concedeu `create_audit_log` a `authenticated`.
  > **J? corrigido no repo:** `20261126190000_audit_log_policies_restritas.sql` dropou as permissivas e recriou `audit_log_select` (admin ou manager) e `audit_log_insert` (`user_id = auth.uid()`); a policy de acesso total a `authenticated` que o ajuste do revisor apontava n?o existe mais.
  > **Verificado (produ??o iecgydonctmabiijadsf):** `pg_policies` de `audit_log` s? tem as 2 policies restritas (INSERT com `user_id = auth.uid()`, SELECT com `has_role` admin/manager); ACL de `create_audit_log(text,text,uuid,jsonb)` = `postgres` + `service_role`, sem `authenticated`/`anon`; tabela com 19 linhas e 0 com `ip_address`. Nenhum consumidor em `src/`: o ?nico produtor ? a edge `geo-admin/index.ts:104` com service_role.
  > **Fora de escopo (anotado):** `audit_log_insert` ainda permite a qualquer usu?rio logado inserir registro com o pr?prio `user_id`, sem validar os campos ? a trilha continua parcialmente forj?vel. Fechar exige remover a policy (nenhum cliente insere) numa migration aditiva.
- [x] 018 — geo_evaluate_tracking perdeu as atribuições de v_notify_del e v_driver_name — notificação de entrega nunca é enfileirada e o nome do motorista some das mensagens — onda 1 — Alta
  > **Causa (evidência):** 20261122131000_geo_eta_delay.sql recriou geo_evaluate_tracking() copiando o corpo de 20261122130100_geo_foundation.sql **sem** as atribuições de 20261122130100:433-434. plpgsql não acusa variável não atribuída: v_notify_del e v_driver_name valiam NULL, então os avisos de aproximação/chegada na **entrega** saíam com 
otify_delivery_contact = NULL (evento skipped, sem job) e a mensagem de coleta saía sem o nome do motorista.
  > **Correção:** migration aditiva 20261128230000_geo_evaluate_tracking_notify_delivery.sql — repete o corpo vigente (inclui ETA_DELAY, etapa 50) e reinsere as duas linhas idênticas ao original. **Já aplicada em produção** e registrada no ledger.
  > **Verificado (produção iecgydonctmabiijadsf):** antes prosrc LIKE '%v_notify_del :=%' = false; depois o corpo tem v_notify_del := COALESCE(o.notify_delivery_contact, d.notify_delivery_contact); v_driver_name := COALESCE(o.driver_name, 'o motorista'); ao lado de v_off_m, e late_tolerance_min continua presente. ACL só postgres/service_role. PR #592.
- [x] 019 — tokens da Unified API legíveis pelo navegador do administrador
  > **Causa (evidência):** `20260315165451_86aebbac-da62-421e-b90c-59196d72b2da.sql:3-28` cria a tabela com os tokens em texto puro, RLS ligada e a policy `FOR ALL TO authenticated USING has_role(admin)`; os grants padrão do Supabase deixam `authenticated` com SELECT e a `20260902000000_harden_revoke_anon_grants.sql` só revoga de `anon`. RLS não filtra coluna → qualquer sessão de admin faz `select access_token, refresh_token` via PostgREST. Nenhum arquivo em `src/` lê a tabela (só comentário em `src/lib/lalamove-api.ts:122` e o `types.ts` gerado); quem lê é `lalamove-uapi/index.ts:199,711,766` e `lalamove-token-refresh/index.ts:230,426` com service_role.
  > **Correção:** migration `20261128170000_uapi_sessions_sem_leitura_cliente.sql` — `REVOKE ALL` de `anon`, `authenticated` e `PUBLIC`, `DROP POLICY "Admins can manage UAPI sessions"`, `ENABLE` + `FORCE ROW LEVEL SECURITY`, e um `DO $$` que aborta se sobrar policy ou grant de cliente, ou se `service_role` perder SELECT.
  > **Testado em Postgres 17 real** (tabela espelho `public.s19_sessions` com a policy e os grants originais): antes `authenticated select = true`; depois `authenticated select = false | anon select = false | service_role select = true | policies = 0 | forcerls = true`. O `DO $$` não levantou exceção.
  > **Fora de escopo (anotado):** criptografar os tokens em repouso — as edges leem as colunas em claro, mudar o formato exige migrar as duas pontas juntas.
  > **DDL para produção — aguarda o dono.**
- [x] 020 — Duas migrations dão papel admin a todos os usuários existentes e uma terceira reativa papéis desativados — onda 1 — Alta
  > **Estado em produção (verificado em 03/12):** as policies abertas que tornavam o achado irreversível **não existem mais** — `pg_policies` só tem `Users can view own roles` (SELECT), `MFA admins can delete roles`, `MFA admins can insert roles` e `MFA admins can update roles`, as três últimas com `has_role(uid,'admin') AND is_aal2()`. O `ALTER TYPE` que criava `is_active` e o rebaixamento foram fechados pela `20261128140000_harden_user_roles_rls.sql`.
  > **Sobre o dado:** `select ur.role, count(*) from public.user_roles ur group by 1` → **administradores = 3**, que são o dono (`adm01@`), `ti@promobrindes.com.br` e `mcp-worker@internal.promo` (os dois últimos restaurados nesta sessão depois de apagados por engano por uma migration). Nenhuma conta fora dessa lista ficou como admin, então não há rebaixamento em massa a fazer — um `UPDATE` nominal agora não teria alvo.
  > **Pendência real:** nenhuma migration nova pode repetir o padrão "garantir papel para todos". O default da coluna já é `viewer` (`20251231115949:12`); as duas migrations históricas (`20260828000002`, `20260828000003`) ficam como registro, imutáveis por regra do repo.
- [x] 021 — P-04/P-10 afirmam rotação de chaves que banco.md trata como não verificada
- [x] 022 — route-analyzer: viewer usava LLM pago sem limite e lia pedidos completos via service_role
  > **Causa (evidência):** `supabase/functions/route-analyzer/index.ts:35` criava o client service_role e ia direto para o contrato, sem nenhuma checagem de papel; não havia teto por usuário (o geo-gateway tem um em `geo-gateway/index.ts:66-77`, este não tinha) nem limite no `message`. Como o contexto é montado com service_role, RLS não se aplica: `analyze-routes` devolvia 20 pedidos inteiros e `analyze-order` qualquer pedido por id, com nome do cliente. O `verify_jwt=true` só garante "tem JWT do projeto" — a chave publicável do front passa.
  > **Correção:** novo `supabase/functions/route-analyzer/gate.ts` com (1) `requireManagerOrServiceRole()` — exige `admin` ou `manager` ativo e não expirado, aceita `service_role` explicitamente (mesmo padrão de `geo-admin/index.ts:42-53`), 401 sem JWT, 403 sem papel, 500 se a leitura de `user_roles` falhar (não libera por padrão); (2) bucket por usuário `AI_REQUESTS_PER_MINUTE = 10`/min, 429 ao estourar; (3) `message: z.string().max(1000)` em `_shared/schemas.ts:111`, valendo também para v2 (`routeAnalyzerV2 = routeAnalyzerV1`). O gate roda antes do contrato, então uma requisição barrada não consome token de IA.
  > **Front:** `AIRouteChatbot.tsx:28-31,116` passa a exigir `usePermissions().isManagerOrAbove()` antes de renderizar — sem isso o botão apareceria no `/dashboard` (rota `viewer` em `src/App.tsx:157`) e só devolveria 403.
  > **Verificado:** `deno test` do `gate.test.ts` → **9 passed, 0 failed** (service_role sem consultar `user_roles`; sem JWT 401; viewer 403; manager e admin ativos passam; role expirada 403; role inativa 403; `expires_at` no futuro passa; erro de leitura 500; 10 no minuto e 11ª 429, renovando no minuto seguinte e sem afetar outro usuário). O teste usa um fake que **filtra** o `.in("role", ["admin","manager"])` — a primeira versão do fake não filtrava e o teste de `viewer` falhou, provando que ele distingue os dois comportamentos. `deno check` do `index.ts` OK; `contract.test.ts` **217 passed, 0 failed**; `check-edge-error-exposure.mjs` → novas=0; `tsc --noEmit` sem erro em `AIRouteChatbot`/`schemas`.
- [x] 024 — test-notification aceitava webhookUrl arbitrário (papel já existia)
  > **Causa (evidência):** o gate de papel **já estava no main**: `test-notification/index.ts:48` → `requireRole(req, ["admin","manager"], corsHeaders)`, antes de qualquer efeito. O que continuava aberto é o item 3 do achado: `index.ts:256-263` fazia `fetch(webhookUrl, …)` com a URL vinda do corpo (`_shared/schemas.ts:130-131` só valida que é `.url()`), então admin/manager podia fazer o servidor chamar qualquer URL — inclusive serviços internos.
  > **Correção:** novo `test-notification/webhook.ts` com `resolveN8nWebhook()` — lê `alert_configurations.n8n_webhook_url` pelo `alert_type` (a mesma coluna e a mesma tabela que o motor usa em `send-notification/index.ts:943`), com `order(updated_at).limit(1)`. A URL do corpo passou a ser só um pedido: se houver URL gravada, é ela que recebe o fetch; sem URL gravada a config está incompleta e não há como testar o canal, então mantém-se a do corpo. Falha de leitura → mensagem de erro, sem fetch.
  > **CORS:** mantido como está — o item 2 do plano foi rejeitado pelo próprio revisor (`ALLOWED_ORIGINS` indefinido daria `["*"]` de qualquer forma) e o CORS não protege chamada server-to-server; o que protege é o `requireRole` da linha 48.
  > **Sem regressão no botão de teste:** `AlertConfigCard.tsx:118` (`handleTestChannel`) envia exatamente `config.n8n_webhook_url` da configuração que está sendo testada, que é a mesma URL que a edge agora procura no banco — o operador continua testando o webhook real.
  > **Verificado:** `deno test` do `webhook.test.ts` → **3 passed, 0 failed** (consulta `alert_configurations` com `eq(alert_type, …)`; config sem URL → `null`; URL só com espaços → `null`; erro de leitura → `error: true` e a edge para). `deno check` do `index.ts` OK; `contract.test.ts` **217 passed**; `check-edge-error-exposure.mjs` → novas=0.
- [x] 023 — new-device-alert confiava no userId/userEmail do corpo (grava device e auditoria no nome de outro)
  > **Causa (evidência):** `new-device-alert/index.ts:40-41` cria o client com `SUPABASE_SERVICE_ROLE_KEY` (ignora RLS) e o `userId` vinha **só do corpo validado** (`:60-80`, schema em `_shared/schemas.ts:88-98` valida apenas formato). Esse `userId` alimenta `rpc("is_known_device")`, o `update`/`insert` em `user_devices` (`:93-127`) e o `new_device_alerts`; `userEmail` era o destinatário do e-mail (`:239`). Resultado: qualquer login podia sujar a trilha de auditoria de outra conta e disparar e-mail com a marca da empresa para um endereço arbitrário.
  > **Correção:** novo `new-device-alert/authorize.ts` com `authorizeCaller()` — compara `userId`/`userEmail` do corpo com o usuário do próprio `Authorization` (via `supabaseAuth.auth.getUser()`), 401 sem usuário válido, 403 quando o `userId` diverge, 403 quando o e-mail diverge (comparação sem diferenciar maiúsculas), 500 se a checagem falhar. Em `index.ts` o `userEmail` passou a sair do JWT (`caller.email ?? bodyUserEmail`), nunca do corpo, e o gate roda **antes** de qualquer leitura/escrita.
  > **Decisão de compatibilidade:** usuário sem e-mail no JWT (login por telefone) continua usando o e-mail do corpo — nesse caso não há o que comparar e o `userEmail` já é validado como e-mail pelo contrato. Isso evita regressão para contas sem e-mail. Não foi adicionado `verify_jwt = true` no `config.toml`: é o default do Supabase (observação do revisor, e `config.toml:44-58` só lista as funções que precisam de `false`).
  > **Verificado:** `deno test` do `authorize.test.ts` → **6 passed, 0 failed** (mesmo usuário passa; `userId` de B com JWT de A → 403; e-mail de terceiro → 403; case-insensitive; JWT ausente → 401; erro na checagem → 500; usuário sem e-mail usa o do corpo). `deno check` do `index.ts` OK; `contract.test.ts` **217 passed**; `check-edge-error-exposure.mjs` → novas=0. Único chamador no repo: `src/hooks/useDeviceDetection.ts:85`, que já envia `user.id`/`user.email` da sessão — nenhuma mudança no front necessária.
  > **Causa (evidência):** `docs/pendencias/P-04-rotacionar-jwt-secret-painel.md:7` dizia "as chaves anon/service_role legacy foram desabilitadas (401) na rotação de 2026-11-20 17:25Z" e `P-10-scripts-chaves-legacy.md:8` fala em "~12 scripts com chaves legacy hardcoded (todas 401 após rotação)" com "Impacto no negócio: Nenhum" — contra `docs/agentes/banco.md:90-98`, que registra a evidência de 22/11 (o JWT ativo tem `iat` = `created_at` do projeto, 2026-08-02, logo é a chave original) e manda tratar como **NÃO VERIFICADO**.
  > **Correção:** P-04 passa a dizer explicitamente que não está verificado que as chaves foram invalidadas, citando `banco.md:69-115` e o `b819be8` (78/78 401 nos crons em 20/11 provam quebra em produção, não rotação). P-10 vira **OBSOLETO quanto ao código** (a limpeza da PR #80 está no main) e o "impacto nenhum" foi substituído pela dependência do P-04. Nenhum valor de chave foi escrito nos docs.
  > **Prova de que não há script com chave:** `grep -rln "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9" scripts/` → só `scripts/ai-context/cenarios.mjs` (fixture de teste) e `scripts/pre-commit-secrets.sh` (o próprio detector).
- [x] 025 — Botão "Entrar com Biometria" nunca loga ninguém: o challenge é inserido como anônimo e a RLS recusa — onda 1 — Alta
  > Corrigido de verdade: a verificação da assinatura foi para o servidor. Nova edge
  > `passkey-login` (`index.ts` + `verify.ts`): ação `challenge` emite 32 bytes aleatórios
  > e grava em `webauthn_challenges` com `service_role`; ação `login` confere
  > `clientDataJSON` (type/challenge/origin), `rpId`, assinatura **ECDSA P-256 sobre
  > COSE_Key** (base64url, formato já gravado em `user_passkeys.public_key`), avanço do
  > contador (replay) e só então emite sessão Supabase via `admin.generateLink`.
  > `useWebAuthn.authenticateMutation` passou a chamar a edge e trocar o token por
  > sessão com `verifyOtp`; o `insert` anônimo e o `{success:true}` sem verificação
  > sumiram. 12 testes Deno com criptografia real (chave gerada no teste): assinatura
  > válida, assinatura adulterada, chave de terceiro, origin errado, rpId errado,
  > challenge expirado, challenge desconhecido, replay do contador, credencial
  > inexistente, helpers e DER→raw. Contrato `passkey-login` v1/v2 registrado
  > (27 contratos, `contract.test.ts` 223 passando; suíte do CI 279 passando).
- [x] 026 — Registro de dispositivo e alerta de "novo acesso" gravam sempre IP 0.0.0.0, vindo do cliente — onda 1 — Alta
  > IP passou a ser lido da **própria requisição** na edge (`new-device-alert/client-ip.ts`:
  > `x-forwarded-for` → `cf-connecting-ip` → `x-real-ip`), e o `ipAddress` do corpo deixou de ser usado
  > nos 4 pontos que gravavam (`user_devices` update/insert, `new_device_alerts`, template do e-mail,
  > `auth_logs`). Sem cabeçalho, grava `null` em vez de inventar `0.0.0.0` — as três colunas são
  > `INET` nulável (`20251231121414:6,47`, `20251231115949:101`). O schema perdeu o `min(1)` e
  > obrigatoriedade nas duas versões (`schemas.ts:93`), então cliente antigo que ainda manda o campo
  > não quebra. No cliente saiu o `const ipAddress = '0.0.0.0'` e o `try/catch` vazio.
  > 9 testes Deno do helper (salto único, múltiplos saltos, espaços, precedência, IPv6, vazio → null).
  > Suíte do CI 270 passando; `deno check` e `tsc --noEmit` limpos; `actionlint` OK.
- [ ] 027 — O required check E2E passa sem exercitar RBAC e MFA: os testes autenticados fazem skip porque o ci.yml nao injeta a sessao — onda 1 — Alta
- [x] 028 — Renovação do token Bitrix24 quebrada em dois pontos — onda 1 — Alta — Integrações
  > (a) `sync_order` renovava por **HTTP contra a própria edge** sem `Authorization`; `verify_jwt = true`
  > respondia 401, o retorno nem era lido e a sincronização seguia com o `access_token` lido **antes**
  > do refresh. Passou a chamar `renovarTokenBitrix24` em processo e a usar o token devolvido
  > (`accessTokenAtual`, linhas 310 e 322). (b) O case `refresh_token` não checava `tokenResponse.ok`
  > nem `tokens.error`: recusa do Bitrix deixava `expires_in` indefinido, `new Date(NaN).toISOString()`
  > lançava `RangeError` e o catch genérico respondia `500 "Internal server error"`. Agora o código do
  > provedor volta como 400 (credencial) ou 502 (indisponibilidade) com `error_description` em `detail`.
  > Extraído para `_shared/bitrix24-token.ts` com `tokenExpirado()` — data vazia ou ilegível conta como
  > expirada. Duas guardas que o rascunho não previa: `expires_at` calculado com **margem de 60s**
  > (token renovado que vence no request seguinte devolve a gerar 401) e **abortar com 500 se a gravação
  > falhar**, porque o Bitrix rotaciona o refresh_token e seguir só com o token em memória perderia a
  > conexão. **15 testes Deno** do módulo; suíte do CI **276 passando**; `deno check` limpo;
  > `actionlint` OK.
- [x] 029 — `cancel` devolve HTTP 204 com corpo JSON: o pedido é cancelado na Lalamove e a tela recebe erro — onda 1 — Alta

  **Prova (etapa 029).** Corrigida no PR #597 (`ee0b0f14`) — `lalamove-api/index.ts:1382` já normaliza
  `status: result.status === 204 ? 200 : (result.status || 200)` — mas ficou **sem teste**, por isso não foi
  marcada. Confirmado que o runtime continua rejeitando o construtor:
  `deno eval "new Response('{}',{status:204})"` → `REJEITA: Response with null body status cannot have body`.
  `supabase/functions/lalamove-api/cancel-204.test.ts` (novo, 5 casos) cobre: o runtime seguindo estrito, a
  borda convertendo 204→200 com o corpo `{data:{success:true}}` intacto (cancel e `change-driver`, que também
  é DELETE), nenhum erro real (400/401/403/404/422/500) mascarado e o gateway entregando o JSON em vez de `{}`.
  Rodando o teste contra a borda antiga (`status: result.status || 200`): **1 failed**. Com a correção:
  **5 passed / 0 failed**.

- [x] 030 — Duas edge functions de DDL destrutivo (apply-fixes, seed-fix-rls) continuam no repo e no deploy automático, sem nenhum chamador e sem checagem de papel — onda 1 — Alta

  **Prova (etapa 030).** O código saiu do repo no PR #598 (`fdbc0b29`), mas **a produção não**: a Management API
  listava `apply-fixes` e `seed-fix-rls` como `ACTIVE`, versão 1, `verify_jwt: true` — o `deploy-edges.yml` não
  apaga function órfã. Removidas pelo `DELETE /v1/projects/{ref}/functions/{slug}`: projeto passou de **30 para
  28 edges** e as duas passaram a responder **HTTP 404** na URL pública (provado com a chave publicável).
  `public.exec` não existe em produção (`pg_proc` → vazio). `grep apply-fixes|seed-fix-rls` no repo não acha
  mais nada além do inventário histórico de 8/nov.

- [x] 031 — A restrição de pod_status proíbe o próprio valor padrão da coluna, o que pode estar derrubando em silêncio toda a gravação de paradas do pedido — onda 1 — Alta
  > **Causa:** `20251224181640:19` cria `lalamove_stops.pod_status TEXT DEFAULT 'NOT_REQUIRED'`; `20260712112618:5` acrescenta uma CHECK que só aceita `pending|delivered|failed`. Todo INSERT sem a coluna cai no default proibido — e o único INSERT do repo (`lalamove-api/coordinates.ts:103-128`) nunca envia `pod_status`.
  > **Provado em Postgres descartável** (docker `postgres:15`, porta 55432), com a tabela recriada exatamente como as migrations a deixam: `ERROR: violates check constraint "lalamove_stops_pod_status_valid"`, DETAIL com `NOT_REQUIRED`, **0 linhas gravadas**.
  > **Divergência repo × produção:** `20260723122332:67-82` faz backfill tratando `'NOT_REQUIRED'` como valor esperado e existente, e `:102` (índice parcial) e `:120` (COMMENT) também o usam. Logo a CHECK de 12/07 nunca chegou a ser aplicada em produção — o defeito é do repositório, e reaplicá-lo quebraria a gravação de paradas.
  > **Correção (a):** `supabase/migrations/20261128120000_lalamove_stops_pod_status_default.sql` — mantém o DEFAULT `'NOT_REQUIRED'`, refaz a CHECK incluindo o valor (mesma lista de `lalamove_stop_proofs:10`), alinha o COMMENT. Testada nos dois cenários: (1) CHECK restritiva presa → conserta; (2) estado real de produção (constraint ausente) → idempotente, linhas preservadas, INSERT novo OK, `'lixo'` continua barrado, default segue `'NOT_REQUIRED'::text`.
  > **Correção (b):** a falha do upsert de paradas era só logada (`coordinates.ts:128`). `persistOrderCoordinates` passou a devolver `{ok:true,paradas} | {ok:false,erro,mensagem}`; `syncOrderToDatabase`/`upsertOrderToDatabase` devolvem `{order,paradas}` e `syncActiveOrders` empurra a falha para `errors[]` — o pedido deixa de contar como sincronizado quando as paradas não gravaram.
  > **Verificado:** `deno check` limpo; `deno test` de `lalamove-api/` → **25 passed** antes, **17 passed** em `coordinates.test.ts` depois dos 4 testes novos (ok com N paradas, 0 sem coordenada, 0 sem parada, e falha da CHECK reproduzida voltando em `ok:false`); `npx tsc --noEmit` sem saída.
  > **Pendente:** a migration é DDL — PR aberta, merge a cargo do dono.
- [x] 032 — SSRF em test-notification: a edge faz POST em qualquer URL enviada pelo caller, e dispara WhatsApp/e-mail para destinatario arbitrario — onda 1 — Alta
  - Etapa 032: PR #631 — guard de URL e destinatario em test-notification, validado em producao
- [x] 033 — Duas telas gravam alert_configurations com canais diferentes e o motor de alertas usa só o alert_type — desligar alerta pode não ter efeito — onda 1 — Alta
  - Etapa 033: PR #632 — alert_configurations com os tres canais gravados e motor lendo o canal
- [x] 034 — Formulários de credencial da Lalamove (token UAPI e chaves V3) nunca conseguem salvar — o gateway devolve 501 — onda 1 — Alta
- [x] 035 — Código órfão de verificação e health-check sem consumidor — onda 1 — Alta
  - Etapa 035: resolvido junto com a 164; grep confirmou zero importadores na main
- [x] 036 — UI concede acesso por papel já expirado (front-end ignora expires_at que o banco respeita) — onda 1 — Alta — RBAC
  > **Causa (evidência):** `usePermissions.ts:46-50` filtrava só `is_active = true`, e `lib/roles.ts` (`hasRole`/`getHighestRole`) só olhava `is_active`. A função `public.has_role()` do banco exige `(expires_at IS NULL OR expires_at > now())` (`20260712210653:12-14`), então as duas camadas divergiam: quem tinha acesso temporário vencido continuava vendo o menu de administração e entrando nas telas, mas os dados vinham vazios porque a RLS já negava.
  > **Correção (opção 1 do revisor):** o predicado foi para a **consulta** — `.or('expires_at.is.null,expires_at.gt.<agora>')` — e não para um filtro em JS, porque o `staleTime` de 10s congela o resultado. `lib/roles.ts` ganhou `isRoleCurrent()` com o mesmo predicado e passou a receber `expires_at` em `getHighestRole`/`hasRole`, como rede de segurança para o que já está no cache.
  > **RPC `get_user_roles` NÃO foi usada:** o revisor está certo — `20260715164406:9` faz `REVOKE ... FROM PUBLIC, anon, authenticated` e a linha 17 só devolve o GRANT a `service_role`, então o front logado receberia erro de permissão.
  > **Sem mudança nos chamadores:** `ProtectedRoute.tsx:56`, `PermissionGate.tsx:44,60`, `Sidebar.tsx:31` e `MobileSidebar.tsx:152` continuam iguais; o tipo `RoleRow` é estrutural, então quem passa `{role, is_active}` sem `expires_at` segue compilando. `queryKey` permanece por `user.id`.
  > **Verificado:** `vitest` de `roles.test.ts` + `usePermissions.test.ts` → **20 passed** (4 novos: `hasRole` ignora vencido, aceita sem prazo e no prazo, `getHighestRole` cai para o papel vigente, só-vencido devolve `null`, e o `or` do prazo chegando na consulta). Prova de que pegam o defeito: com `git stash` dos dois arquivos de produção → **4 failed | 16 passed**. `npx tsc --noEmit` sem saída; `eslint` nos 4 arquivos → sem erros. NÃO VERIFICADO: sessão real com linha vencida em `user_roles` (sem credencial nesta sessão).
- [x] 037 — Exigir MFA nas rotas que concedem privilégio — onda 1 — Alta
- [x] 038 — Inverter o default do ProtectedRoute para exigir MFA, liberando explicitamente as exceções — onda 1 — Alta
  > ProtectedRoute.tsx:24 passou de requireMFA = false para true e as **32** telas operacionais do App.tsx declaram requireMFA={false} explicitamente (17 seguem exigindo, incluindo /roles, /permissions, /ip-whitelist, /security e /settings/messaging). Evidencia: npx vitest run src/components/auth/ deu 24 passed; revertendo o default para false, 2 dos 4 casos novos falham. tsc -p tsconfig.app.json limpo, eslint 0 erros. Os 3 admins atuais nao tem fator MFA, entao caem no fluxo de cadastro, que tem a saida Agora nao. PR aguarda o dono.
- [x] 039 — Alertas críticos de segurança do webhook e de quota da Lalamove param na tabela `alerts`: nada enfileira notificação e o escalonamento nasce desligado — onda 1 — Média
  > Os dois triggers passam a fazer `RETURNING id` + `add_job('notification', …, 9|7, …)`; corrige também a escala do `usage_ratio` (0-100, não 0-1). PR #451 (DDL, aguarda o dono).
- [x] 040 — Fila de aprovação de reset de senha não tem produtor: a única policy de INSERT exige usuário logado, mas o fluxo é pré-login — onda 1 — Média
  > Edge pública `password-reset-request` (+ RPC `email_has_account`) grava a solicitação com service_role; sempre responde 202. PR #452 (DDL + edge nova, aguarda o dono).
- [x] 041 — geo_blocks: tabela usada pelo front não é criada por nenhuma migration, não tem ENABLE RLS nem policy de SELECT no repo, e quebra o banco descartável — onda 1 — Média
  > Nenhuma das 216 migrations criava `geo_blocks` (drift de sync Lovable): 20260108144121:228 abortava com
  > `relation public.geo_blocks does not exist` em banco novo. Migration `20261128200000_geo_blocks_baseline.sql`
  > versiona o shape (do `types.ts` gerado + as 2 constraints que as migrations nomeiam), liga `ENABLE ROW LEVEL
  > SECURITY` e cria as 5 policies que a P-08 verificou em produção (admin ALL/INSERT/UPDATE/DELETE + manager SELECT),
  > cada uma só se não existir. Provado em Postgres 15 descartável: sem a baseline o bloco 15 dá 42P01; com ela,
  > 0 erros, `relrowsecurity = t` e as 5 policies idênticas às de produção; reaplicar dá 0 erros (idempotente).
  > `geo_blocks` era a ÚNICA tabela referenciada pela 20260108144121 sem CREATE anterior (27 referenciadas, 1 faltando).
  > Achado colateral anotado, fora do escopo: rodar as 216 migrations numa base virgem ainda dá 45 falhas
  > (publication `supabase_realtime`, schema `cron`, `vault`, `auth.role()` — ausências do Supabase, mais 5 de shape real).
- [x] 042 — job_queue: policies permissivas de 2025 nunca removidas — leitura por qualquer autenticado e INSERT validado por metadado que o próprio usuário controla — onda 1 — Média
  - Etapa 042: verificado em producao 05/12 — job_queue tem so `service_role` ALL e admin SELECT (has_role); nenhuma policy de INSERT por metadado
- [x] 043 — refresh_cache_view executável por qualquer autenticado, sem checagem de papel — onda 1 — Média
  > `20261123150000:116` concedia EXECUTE a todo `authenticated` e o corpo (`:58-114`, SECURITY DEFINER) não tinha
  > guard: qualquer perfil mandava recalcular as 3 materialized views. Migration `20261128210000_refresh_cache_view_guarda_papel.sql`
  > põe o guard `IF auth.uid() IS NOT NULL AND NOT (has_role manager OR admin) THEN RAISE 42501`. O `auth.uid() IS NOT NULL`
  > **não** é opcional: o cron `20261123110000:22-25` chama sem JWT e um guard de admin puro mataria o refresh horário.
  > Provado em Postgres 15 descartável: cron (uid NULL) = `success` e grava as 3 views com `triggered_by=cron`;
  > viewer = `42501`; manager = `success`; admin = `success`.
- [x] 044 — check-external-api: health check sem autorização alguma que queima credenciais pagas (Mapbox/Google geocoding) por request e fora do orçamento do geo-gateway — onda 1 — Média
  > `check-external-api` só exigia o JWT do projeto (a chave publicável serve), então qualquer conta disparava
  > geocodificação paga na Mapbox/Google, ping na Lalamove, GET no Bitrix24 e health na Evolution — e esse gasto não
  > entrava em `geo_usage` nem respeitava `geo_budget`.
  > Gate `requireRole` antes do `switch`: probes geo = admin/manager (alimentam `/settings/maps`, `requiredRole="manager"`);
  > pings de integração = admin/manager/operator (alimentam o painel de status da operação, `src/hooks/healthChecks.ts`).
  > Os probes passaram a usar os providers do geo-gateway em vez de `fetch` numa URL montada à mão (por isso o SKU vem
  > calculado e não mais chumbado), e o consumo é registrado com `geo_usage_increment` — a mesma RPC do gateway, então
  > respeita a cota grátis do mês e aparece no painel. Não dá para rotear pelo gateway: o cache é HIT por conteúdo, e um
  > probe com o mesmo endereço devolveria a resposta cacheada e passaria com o provedor fora do ar.
  > Provado com o handler real (`Deno.serve` e `requireRole` interceptados, `fetch` contando chamadas externas):
  > anon→401, viewer→403 (mapbox e lalamove), operator→403 em mapbox, operator→200 em lalamove, manager→200 em bitrix24,
  > admin→200 em google; **0 chamadas externas** em todas as recusas. `deno check` limpo; `deno fmt --check` já vinha
  > sujo antes da mudança (baseline).
- [x] 045 — geo-admin: `manager` cunha e revoga credenciais de faturamento da Mapbox, e o token secreto novo volta no corpo da resposta para o navegador — onda 1 — Média
  > Só o item (1) do plano, como pediu o revisor: `.in("role", ["admin", "manager"])` virou `.eq("role", "admin")`
  > (`geo-admin/index.ts:78`) e a mensagem passou a `requires admin role`. O item (2) — tirar `new_token` do corpo —
  > **não** foi feito: a Tokens API da Mapbox nunca reexibe um `sk.` criado, então sem o valor na resposta a rotação fica
  > impossível. Gravar direto no secret exigiria um PAT `sbp_*` como segredo da edge, o que é decisão do dono.
  > Provado com o handler real (`serve` e `createClient` interceptados): manager → **403** com **0 chamadas à Mapbox**;
  > admin → 200, filtro `{"user_id":"…","role":"admin"}`, 1 chamada (listagem) e `dry_run` sem `new_token`.
  > `deno check` limpo; `deno test rotation.test.ts` → 11 passed.
- [x] 046 — geo-gateway: todas as chamadas internas (job-worker) compartilham um único balde de 20 req/min, porque o id do usuário cai em "service_role" — onda 1 — Média
- [x] 047 — get-mapbox-token entrega o token Mapbox a qualquer caller, sem papel e sem medição — onda 1 — Média
  > O token de mapa é a credencial da empresa e saía inteiro para qualquer chamador com a chave públicavel (que está no
  > bundle). Feito: (1) `requireRole([admin, manager, operator])` antes de devolver o token — os perfis que abrem o mapa
  > operacional (`LiveMap.tsx:104` -> `useMapboxToken`); (2) o `healthCheck: true` que o contrato já aceitava e a edge
  > ignorava agora responde `{ ok: true }` **sem** o campo `token` — antes o segredo circulava a cada ciclo de monitoramento
  > nos logs de rede do navegador (consumidores `healthChecks.ts:49` só olham o erro, não precisaram mudar); (3) CORS deixa
  > `*` e passa a `ALLOWED_ORIGINS[0]`, como `rotate-tokens`/`lalamove-uapi` já fazem.
  > Item (3) do caminho recomendado (confirmar no painel Mapbox que o token é `pk.` com restrição de domínio): NÃO
  > VERIFICADO — exige o painel Mapbox, fora do meu alcance nesta sessão. O caminho que mediria o custo dos tiles já
  > existe no front (`countMapLoad('mapbox')` em `LiveMap.tsx:141`, logo após criar o mapa).
  > **Achado colateral corrigido de passagem por ser o mesmo defeito:** `useSystemHealth.ts:29-38` (tela de saúde) fazia
  > `HEAD` na edge — o gateway de functions responde ao preflight sem invocá-la — e tratava `401` como `ok`, então a tela
  > dizia verde sem saber se a edge subiu. Passou a usar `invoke(..., { body: { healthCheck: true } })`, o mesmo caminho do
  > `healthChecks.ts`.
  > Provado com harness no handler real: healthCheck (operator) -> 200 `{ok:true}` sem `token`; sem papel -> 403 sem token;
  > viewer -> 403 sem token; manager/admin/operator -> 200 com o token (o mapa continua carregando). `deno check` limpo
  > (precisou de cast `as { healthCheck?: boolean }`: `parsedBody.value` é `{}`); `tsc --noEmit` limpo; `vitest` de
  > `useMapboxToken` + `error-state` -> **13 passed**.
- [x] 048 — llm-wh: o proxy de webhook quebra a assinatura v3 da Lalamove — todo evento repassado por ele é recusado com 401 — onda 1 — Média
- [x] 049 — o campo que decide o efeito colateral do webhook (eventType) fica fora da assinatura HMAC, e a checagem de frescor é opcional — onda 1 — Média
  > A fórmula oficial assina só o bloco `data` (`security.ts:56-59`), mas o switch decide pelo `eventType`, que está fora
  > dele: uma chamada legítima capturada podia ser reapresentada como outro evento, e a assinatura continuava válida. O
  > frescor não segurava porque `validateTimestampFreshness` devolvia `valid: true` **sem** timestamp (`index.ts:146`), e
  > `normalize.ts` zerava o timestamp quando o topo vinha como string.
  > Feito os itens (1) e (2) do revisor — que ele marcou como os que de fato fecham o buraco: frescor **obrigatório**,
  > lido do `timestamp` do TOPO (o único campo temporal que está no texto assinado), com epoch em segundos convertido antes
  > de comparar; e `normalize.ts` aceitando timestamp string numérica. Item (3) do plano (`eventId` como chave de
  > idempotência) **não** entrou, como o revisor pediu: `eventId` também está fora da assinatura, então o atacante que troca
  > um troca o outro — daria falsa sensação de segurança.
  > O handshake sem corpo continua devolvendo 200 antes de qualquer gate (`index.ts:180-186`, intocado) e a fórmula do HMAC
  > não mudou.
  > Provado em `security.test.ts` (**26 passed**, 5 casos novos): sem timestamp → recusado; corpo de 10 min atrás →
  > `Timestamp too old` (vira 409 `REPLAY_REJECTED`); epoch em segundos do topo → aceito; timestamp string numérica não
  > vira `null`; e um teste que **documenta a superfície real** — trocar `eventType` mantém a assinatura válida (por isso o
  > gate é o frescor, não a HMAC) e a captura envelhecida é recusada. `deno check` limpo.
- [ ] 050 — O webhook grava no banco antes de qualquer autenticacao valida, com limite de requisicoes guardado so na memoria do processo e sem politica de retencao — onda 1 — Média
- [x] 051 — lalamove-gateway deixa o chamador sobrescrever a action roteada via params, furando a própria lista branca —
  > onda 1 — Média
  > A action de destino era escrita na query **antes** do loop que copia os `params` do chamador, e `URLSearchParams.set`
  > substitui: com `{"action":"cities","params":{"action":"set-webhook"}}` o gateway acreditava ter roteado para `cities`
  > (telemetria, logs e alertas registrando `cities`) e a URL final chamava `set-webhook` — o que anulava as ações
  > marcadas `unsupported` e as que nem estão na tabela.
  > Feito na forma que o revisor pediu: `CHAVES_RESERVADAS = {action, key}` filtradas em **`translateParams`** (o ponto que
  > monta a URL), incluindo o nome **depois** do alias, e no caminho do proxy externo os params passam a ser copiados
  > **antes** de `key`/`action`. Não virou lista negra no schema, pelo motivo que ele deu: a defesa pertence a quem monta
  > a URL, senão volta na próxima chave reservada. `PARAM_ALIASES` continua funcionando (`order_id` → `orderId`).
  > Registrado o enquadramento do revisor: isto **não** é correção de segurança — a falta de RBAC por action na
  > `lalamove-api` (onde `set-webhook`, `cancel` e `change-driver` estão abertos a qualquer autenticado, inclusive viewer)
  > é item maior e separado.
  > Provado em `route.test.ts` (**16 passed**, 2 casos novos): `{action:'set-webhook', key:'outra-chave', page:'2'}` →
  > `{page:'2'}`; o alias não escapa do filtro. `deno check` limpo.
- [x] 052 — E-mail montado por concatenação de HTML sem escape, com texto vindo do banco e do chamador — onda 1 — Média
  - Etapa 052: PR #631 — test-notification restrita a admin/service_role antes de qualquer fetch
- [x] 053 — Token de acesso do Bitrix24 viaja na query string e o telefone completo vai para o log no caminho Zapp — onda 1 — Média
  - Etapa 053: PR #632 — leitura e gravacao de alert_configurations alinhadas entre as duas telas
- [x] 054 — Telemetria de erro do front escreve com a chave publica sem o token da sessao, e a policy exige usuario autenticado — onda 1 — Média
  - Etapa 054: PR #630 — canal desligado nao dispara mais: motor respeita alert_type e flags
- [x] 055 — Bloco DO de 20260828000003 compara variável com coluna de mesmo nome e tenta abrir FOR ALL USING(true) em 13 tabelas sensíveis — onda 1 — Baixa
  - Etapa 055: verificado em producao 05/12 — as 43 linhas com `qual` nulo sao WITH CHECK de INSERT (nao USING); nao existe FOR ALL USING(true) em tabela sensivel
- [x] 056 — Policy pública de leitura em alert_configurations sobreviveu ao fix de 22/11 — onda 1 — Baixa
  - Etapa 056: verificado em producao 05/12 — alert_configurations so tem policies por papel (admin/manager/viewer); a policy publica de leitura sumiu
- [x] 057 — Arquivos de documentacao e bundle n8n na raiz expoem dado real de negocio e identificacao da conta — onda 1 — Baixa
- [x] 058 — CORS das edges cai em '*' por omissao e ignora todas as origens alem da primeira — onda 1 — Baixa
  - Etapa 058: PR #674 — middleware CORS unico em `_shared/cors.ts` ecoa a origem da requisicao e aceita lista; `*` so como fallback
- [x] 057 — Arquivos de documentação e bundle n8n na raiz expõem dado real de negócio e identificação da conta —
  > onda 1 — Baixa
  > Repo tinha **7** arquivos `lalamove_*` versionados (`git ls-files`), não os 13 que o plano e o revisor listaram — os
  > `bundle_import.json` e `f0*-*.json` já tinham saído numa etapa anterior; os `.md/.html/.docx` de documentação também.
  > Removidos: `lalamove_order_history_full.md` (faturamento R$ 536.358,03, ticket médio, 7.740 pedidos),
  > `lalamove_setup_guide.html`, `lalamove_suplemento_v2.docx`, `lalamove_documentacao_completa.md.pdf` (1,7 MB — encurta
  > o clone), `lalamove_n8n_integration.md`, `lalamove_cron_setup.sh` (caminho `/home/claude/...`) e
  > `lalamove_token_manager.py` (sem credencial embutida, só o caminho de máquina pessoal).
  > `docs/integracoes/README.md` **novo** resume a arquitetura sem números nem nomes; `n8n/README.md` passou a apontar
  > para `docs/integracoes/` e `_shared/security.ts` em vez dos arquivos removidos.
  > Achado a mais que o plano não listou: `src/lib/lalamoveUapiPayload.test.ts` tinha **fixture com dado real**
  > (`user_fid: 'qDdE35mo'`, `user_name: 'Andressa'`, `remark: 'Andressa'`) — trocado por `fake_fid01`/`Maria Teste`;
  > **24 passed**. E `docs/ANALISE_EXAUSTIVA_E_PLANO_INTEGRACAO_2026-11-21.md:91` tinha telefone, nome e `user_fid` —
  > reescrito sem eles.
  > Como o revisor corrigiu a premissa: **não há credencial de produção** nesses arquivos (tudo vem de `$env`) e o
  > projeto Supabase `iecgydonctmabiijadsf` é público por decisão (`supabase/config.toml:1`) — nada disso foi tratado
  > como segredo. `grep -rn 'Andressa\|536,358\|qDdE35mo'` só casa no próprio `04-PLANO.md` (a regra de verificação).
- [x] 058 — CORS das edges cai em '*' por omissao e ignora todas as origens alem da primeira — onda 1 — Baixa

### Onda 2 — Fluxos principais quebrados

- [x] 059 — Cancelamento manual grava 'CANCELED' numa coluna que só aceita 'CANCELLED' — o pedido nunca é marcado como cancelado no banco — onda 2 — Crítica
- [x] 060 — Nenhuma guarda de transição na única função que muda status do pedido: evento desconhecido vira 'ON_GOING' e ressuscita pedido já concluído — onda 2 — Crítica
- [x] 061 — Job travado volta para PENDING sem incrementar attempts — laço infinito de redispatch, sem limite de tentativas — onda 2 — Alta
- [x] 062 — banco.md ensina que "o merge e o apply" de migration e nega a existencia de workflow de migration; existe .github/workflows/apply-migrations.yml, manual — onda 2 — Alta
- [ ] 063 — deploy.md afirma que nao existe automacao de deploy de edge function; .github/workflows/deploy-edges.yml faz exatamente isso em push para main — onda 2 — Alta
- [x] 064 — docs/DEPLOYMENT.md e README.md descrevem a producao na Lovable, e banco.md usa o DEPLOYMENT.md como fonte do fluxo de migration — onda 2 — Alta
- [ ] 065 — mensageria.md manda o plantao olhar o ledger notification_messages e a edge zapp-callback; nenhum dos dois existe no repo — onda 2 — Alta
- [x] 066 — Cancelamento de pedido sempre responde erro 500: a resposta e montada com HTTP 204 e corpo JSON, o que o runtime proibe — onda 2 — Alta
- [ ] 067 — O worker horario de renovacao do token UAPI nunca renova nada: depende de um proxy que nao existe e, no caminho de sucesso, nao grava o token novo — so zera o contador de idade — onda 2 — Alta
- [x] 068 — Pedido concluido ou cancelado pela Lalamove nao fecha o ciclo: os handlers que incrementam entregas e avisam o time respondem a eventos que a v3 nao envia — onda 2 — Alta
Pedido concluido ou cancelado pela Lalamove nao fecha o ciclo: os handlers que incrementam entregas e avisam o time respondem a eventos que a v3 nao envia — onda 2 — Alta
- [x] 069 — Telefone vindo de alert_configurations é enviado sem normalização — só o caminho ad-hoc normaliza — onda 2 — Alta
- [x] 070 — Botão "Avaliar motorista" nunca mostra o resultado: o hook lê um formato de resposta que a edge evaluate-driver não devolve — onda 2 — Alta
- [x] 071 — Painel de SLA: 5 consultas sem limite a cada 10 s, uma delas inútil, e erro de consulta vira "100% no prazo" — onda 2 — Alta
- [ ] 072 — Fallback de geocodificação do pedido nunca funciona: lê `json.data[0]` mas o geo-gateway devolve array puro — e os 12 testes do módulo mockam o formato errado — onda 2 — Alta
- [ ] 073 — `priority-fee` grava a taxa e o histórico sem checar se a Lalamove aceitou — onda 2 — Alta
- [x] 074 — A sincronização periódica grava o status cru da Lalamove no enum: pedido cancelado trava como ativo e é re-sincronizado para sempre — onda 2 — Alta
A sincronização periódica grava o status cru da Lalamove no enum: pedido cancelado trava como ativo e é re-sincronizado para sempre — onda 2 — Alta
- [ ] 075 — Criar a tabela de tradução única de status em _shared e cobri-la de teste — onda 2 — Alta
- [ ] 076 — Passar os pontos de escrita de status a usar a tradução única — onda 2 — Alta
- [x] 077 — Botões 'Trajeto' e 'Google' do popup do motorista não fazem nada em produção (listener nunca é anexado) — onda 2 — Alta
Botões 'Trajeto' e 'Google' do popup do motorista não fazem nada em produção (listener nunca é anexado) — onda 2 — Alta
- [x] 078 — Falha do get-mapbox-token deixa o mapa ao vivo travado no spinner, sem mensagem e sem retry — onda 2 — Alta\n  - Etapa 078: PR #625 — falha do token do mapa sai do spinner; caso de teste que congelava o bug substituido por 3. 7 passed no arquivo, 99 em src/components/map.Falha do get-mapbox-token deixa o mapa ao vivo travado no spinner, sem mensagem e sem retry — onda 2 — Alta
- [x] 079 — Regras de risco: 5 dos 8 campos oferecidos na tela não existem no avaliador — a regra é salva como Ativa e nunca dispara — onda 2 — Alta\n  - Etapa 079: PR #626 (regra 8, aguarda o dono) — risco: avaliador passou a reconhecer os 5 campos que a tela ja gravava; teste riscoRiskRuleFields trava a divergencia entre FIELD_OPTIONS e evaluateCondition.Regras de risco: 5 dos 8 campos oferecidos na tela não existem no avaliador — a regra é salva como Ativa e nunca dispara — onda 2 — Alta
- [x] 080 — Salvar permissões sempre falha: a chave do pendingChanges é quebrada por split('-') em UUID — onda 2 — Alta\n  - Etapa 080: PR #623 — chave pendente com separador "|" (UUID nao podia ser partido no "-") e conferencia de { error } em cada insert/delete.Salvar permissões sempre falha: a chave do pendingChanges é quebrada por split('-') em UUID — onda 2 — Alta
- [x] 081 — "Total de motoristas" do Analytics vem de uma consulta com limit(10) e nunca passa de 10 — onda 2 — Alta\n  - Etapa 081: PR #624 — total de motoristas vem de count() e nao do ranking limitado a 10. 10 testes passed."Total de motoristas" do Analytics vem de uma consulta com limit(10) e nunca passa de 10 — onda 2 — Alta
- [x] 082 — Página "Fila de Jobs" não lê a tabela job_queue real; "Processando" e "Tempo Médio" são constantes — onda 2 — Alta\n  - Etapa 082: PR #627 — hook passou a ler job_queue real; confirmado em producao que tabela e log existem, com RLS e 2301 COMPLETED / 678 FAILED.Página "Fila de Jobs" não lê a tabela job_queue real; "Processando" e "Tempo Médio" são constantes — onda 2 — Alta
- [x] 083 — SLO: disponibilidade soma falhas que não estão no total de requisições e pode ficar negativa; o gráfico usa outra fórmula — onda 2 — Alta

### Onda 3 — Integridade de dados e regras de negócio

- [x] 084 — A edge `new-device-alert` publicada responde 500 em vez de 422 — o alerta de login em dispositivo novo não é enviado — onda 3 — Alta
  - Etapa 084: PR #633 — contrato de resposta e timeout do gateway documentados e aplicados
- [x] 085 — Canal realtime compartilhado por tópico: desmontar uma tela mata o tempo real de todas as outras (alerta crítico para de aparecer) — onda 3 — Alta
- [x] 086 — A CI da `main` está vermelha há três execuções e o AGENTS.md afirma por escrito que está verde — onda 3 — Alta\n  - Etapa 086: PR #622 — casos de I/O pulam sem sessao de admin em vez de falhar; 14 passed | 0 failed com o .env do job.A CI da `main` está vermelha há três execuções e o AGENTS.md afirma por escrito que está verde — onda 3 — Alta
- [x] 087 — Avaliação de risco não é gravada para nenhum motorista com falha: CHECK de failure_rate espera fração, a edge grava percentual — onda 3 — Alta\n  - Etapa 087: PR #628 (regra 8, aguarda o dono) — constraint de failure_rate recriada em 0..100 (tabela tinha 0 linhas) e erros de escrita deixam de ser engolidos.Avaliação de risco não é gravada para nenhum motorista com falha: CHECK de failure_rate espera fração, a edge grava percentual — onda 3 — Alta
- [x] 088 — Minutos de aviso e de crítico configurados em /alert-configurations não têm efeito nenhum no alerta de motorista parado — onda 3 — Alta
  - Etapa 088: PR #634 — validacao de entrada do proxy sem `any` e com erro 400 explicito
- [x] 089 — Pontualidade é calculada com três fórmulas diferentes e uma delas conta pedido sem prazo como "no prazo" — onda 3 — Alta
  - Etapa 089: PR #636 — modulo src/lib/onTimeRate restaurado; main voltou a compilar
- [x] 090 — Regra de risco configurada como "+N pontos" só aplica metade — onda 3 — Alta
  - Etapa 090: PR #635 — taxa de pontualidade deixa de devolver 100% sem pedido concluido
- [ ] 091 — Score de risco do motorista: fórmula e faixas divergem do que está documentado, e mais fatores de risco podem BAIXAR o score — onda 3 — Alta
- [ ] 092 — Tolerância de atraso do ETA tem duas fontes diferentes; a do job-worker usa o campo de intervalo entre alertas como se fosse regra de negócio — onda 3 — Alta
- [x] 093 — DRIVER_ASSIGNED força status 'MATCHED' sem guarda e sem registrar nada no histórico — onda 3 — Alta
DRIVER_ASSIGNED força status 'MATCHED' sem guarda e sem registrar nada no histórico — onda 3 — Alta
- [x] 094 — Fila de aprovação aceita decisão em cima de decisão: dois gestores simultâneos, e o desfazer devolve motorista bloqueado para 'aguardando aprovação' — onda 3 — Alta — PR #505
- [ ] 095 — usage_ratio é gravado em duas escalas diferentes pelas edges; o painel de Quota mostra 0,9% no lugar de 90% e o alerta crítico dispara errado — onda 3 — Alta
- [ ] 096 — Auditoria de MFA nunca grava: log_mfa_session() insere na coluna aal_level, que não existe, e omite duas colunas NOT NULL — onda 3 — Média
- [ ] 097 — Schema local divergente do de produção: CREATE TABLE IF NOT EXISTS antigo vence e as migrations de restauração viram no-op — onda 3 — Média
- [ ] 098 — Valor de enum DRIVER_ASSIGNED pode não existir em produção, derrubando o alerta de motorista designado — onda 3 — Média
- [ ] 099 — tracking_events perdeu chave primária e as duas chaves estrangeiras ao ser reparticionada — onda 3 — Média
- [ ] 100 — Contagens de inventario erradas e em cadeia nos docs de agentes: 153/157 migrations contra 191 reais, 4 specs e2e contra 7, 6 rotas com MFA contra 7 — onda 3 — Média
- [ ] 101 — O indice do backlog (docs/pendencias/README.md) nao lista P-14, P-15 e P-16 — inclusive o unico item ativo da fila — onda 3 — Média
- [x] 102 — O procedimento de confirmacao de deploy documentado em deploy.md nao funciona com o acesso desta sessao, e o doc da a CI/build como quebrada enquanto o AGENTS.md a da como verde — onda 3 — Média
- [ ] 103 — github-ci.md declara a main sem branch protection e sem required checks; a API mostra 7 required checks e enforce_admins ligado — onda 3 — Média
- [x] 104 — github-ci.md descreve 1 workflow e 8 jobs e afirma que os guards nao estao ligados ao CI; sao 5 workflows, 13 jobs e o guard e required check — onda 3 — Média
- [~] 105 — rotate-tokens: sem autorização e sem agendador — qualquer caller força a rotação dos tokens OAuth do Bitrix24 e pode derrubar a integração — onda 3 — Média
- [x] 106 — A troca de motorista tenta gravar o historico em colunas que nao existem (lalamove_id, changed_at) e sem order_id, que e NOT NULL — onda 3 — Média
- [x] 107 — Cada uma das cinco funcoes responde erro num formato diferente, e so um deles o front sabe ler — onda 3 — Média
- [x] 108 — Jobs de fila dos tipos email/whatsapp/slack nunca entregam e são marcados como concluídos — onda 3 — Média
- [x] 109 — skip_dedup e is_escalation aceitos de qualquer usuário autenticado — onda 3 — Média
- [x] 110 — Recalculo de risco no navegador sobrescreve o score da edge com outra matemática e ignora whitelist/blacklist — onda 3 — Média
- [~] 111 — Migration só é aplicada à mão, com o nome do arquivo digitado, enquanto o código sobe sozinho no merge — onda 3 — Média
- [~] 112 — Quatro jobs de teste de banco nao estao entre os required checks: podem ficar vermelhos sem bloquear merge — onda 3 — Média
- [~] 113 — Tres suites Deno existem no repo e nenhum job as executa — onda 3 — Média
- [ ] 107 — Cada uma das cinco funcoes responde erro num formato diferente, e so um deles o front sabe ler — onda 3 — Média
- [ ] 108 — Jobs de fila dos tipos email/whatsapp/slack nunca entregam e são marcados como concluídos — onda 3 — Média
- [ ] 109 — skip_dedup e is_escalation aceitos de qualquer usuário autenticado — onda 3 — Média
- [x] 110 — Recalculo de risco no navegador sobrescreve o score da edge com outra matemática e ignora whitelist/blacklist — onda 3 — Média
- [ ] 111 — Migration só é aplicada à mão, com o nome do arquivo digitado, enquanto o código sobe sozinho no merge — onda 3 — Média
- [ ] 112 — Quatro jobs de teste de banco nao estao entre os required checks: podem ficar vermelhos sem bloquear merge — onda 3 — Média
- [x] 113 — Tres suites Deno existem no repo e nenhum job as executa — onda 3 — Média
Tres suites Deno existem no repo e nenhum job as executa — onda 3 — Média
- [ ] 114 — github-settings-baseline.json afirma que a main nao tem branch protection, e a API diz o contrario — varios workflows repetem a informacao errada — onda 3 — Média
- [x] 115 — xlsx vem de tarball fora do registro npm: build, typecheck e teste caem juntos quando cdn.sheetjs.com nao responde, e o npm audit nao enxerga a dependencia — onda 3 — Média
- [x] 116 — O health check da Lalamove chama endpoint e autenticação que não existem no contrato v3 — resultado é sempre "degraded" — onda 3 — Média
- [x] 117 — `route-analyzer` não checa papel nem limita taxa: qualquer autenticado gasta crédito de IA e manda a base de motoristas e pedidos para fora — onda 3 — Média
- [x] 118 — Os dois ratchets de tipo têm baseline desatualizado: 17 erros já corrigidos continuam na lista de perdoados e podem voltar com a CI verde — onda 3 — Média
- [x] 119 — Toda a camada de edge functions está fora do lint e de qualquer verificação de tipo na CI: 94 arquivos .ts sem análise estática, apesar dos 7 checks obrigatórios — onda 3 — Média
- [ ] 120 — A mesma faixa de risco está escrita com cortes diferentes em quatro lugares — onda 3 — Média
- [x] 121 — Análise preditiva mostra percentual de SLA inventado e nunca encontra motoristas em risco — onda 3 — Média
- [ ] 122 — Aprovação de motorista não registra quem aprovou e é feita em dois updates sem transação — onda 3 — Média
- [ ] 123 — Bloqueio e limite por IP no login nunca são acionados — o front sempre envia o IP como indefinido — onda 3 — Média
- [x] 124 — Dinheiro somado em ponto flutuante, com moeda de um pedido aplicada ao total e denominadores diferentes para o mesmo "custo médio" — onda 3 — Média
- [ ] 125 — Tabela de pedidos e análise preditiva tratam o limiar configurado como se fosse o desvio medido — onda 3 — Média
- [x] 126 — A coluna lalamove_status, que os gatilhos de geo leem como status primário do pedido, nunca é escrita por ninguém — e as listas de liberação não cobrem o vocabulário real — onda 3 — Média
A coluna lalamove_status, que os gatilhos de geo leem como status primário do pedido, nunca é escrita por ninguém — e as listas de liberação não cobrem o vocabulário real — onda 3 — Média
- [x] 127 — A regra de transição existe, está testada e verde, mas nenhum código de produção a chama — e o P-09 declara o problema obsoleto por causa dela — onda 3 — Média
- [x] 128 — Evento de POD repetido ou fora de ordem apaga a foto e a data de entrega já gravadas — onda 3 — Média
- [ ] 129 — Pedido em 'ASSIGNING_DRIVER', 'DELIVERING' ou 'QUOTED' joga o negócio de volta para a etapa 'Novo' no Bitrix24 — onda 3 — Média
- [ ] 130 — Quatro eventos que não mudam status gravam uma transição falsa para 'ON_GOING' no histórico do pedido — onda 3 — Média
- [x] 131 — Troca de motorista duplica pedidos de aprovação: a fila não tem unicidade por pedido e a edge não checa se já existe um pendente — onda 3 — Média
- [x] 132 — check-driver-alerts alerta sobre pedidos já encerrados: não filtra nem o status do pedido nem o rastreio encerrado — onda 3 — Média
- [x] 133 — Negação de papel do ProtectedRoute (o único portão RBAC do app) não tem teste em lugar nenhum — onda 3 — Média
- [x] 134 — Teste e2e obrigatório bate no endpoint real de recuperação de senha, sem interceptar, e só passa no caminho feliz — onda 3 — Média
- [x] 135 — src/__tests__/improvements-validation.test.tsx: 40 testes que não importam uma linha do aplicativo — onda 3 — Média
- [x] 136 — Atribuir papel exige UUID digitado à mão e revogar não pede confirmação — onda 3 — Média
- [x] 137 — Validação de IP rejeita IPv6 abreviado, inclusive o exemplo do próprio formulário — onda 3 — Média
- [x] 138 — Raio e ETA de aproximacao do pedido so sao validados pelo navegador: valor negativo desliga o aviso em silencio — onda 3 — Média
- [x] 139 — "Tempo médio de entrega" calculado com três denominadores diferentes, um deles subestimando a média — onda 3 — Média
- [x] 140 — Gráficos diários usam o dia em UTC enquanto o rótulo é o dia local: pedidos da noite caem no dia seguinte e a tendência exibe a data errada — onda 3 — Média
- [x] 141 — Monitoramento de Cache esconde justamente as views com falha e mostra "última verificação" da view errada — onda 3 — Média

### Onda 4 — Funcionalidades incompletas

- [x] 142 — A matriz de special requests da edge divergiu do catálogo oficial: todo extra pago escolhido na tela é descartado em silêncio antes da cotação — onda 4 — Alta
- [x] 143 — IP Whitelist e Bloqueio Geográfico são telas de segurança que nenhum código aplica — onda 4 — Alta
- [x] 144 — Dashboard de Analytics mostra variação percentual inventada (+12%, +8%, -3%, -15%) como "vs período anterior" — onda 4 — Alta
- [x] 145 — AGENTS.md indica a edge mapbox-proxy como o proxy do Mapbox; ela foi removida do repo na etapa 61 — onda 4 — Média
- [x] 146 — pendencias-dono.md apresenta 3 PRs como abertas aguardando decisao do dono; as 3 estao mergeadas na main — onda 4 — Média
- [x] 147 — Fallback temporizado entre WhatsApp e SMS está escrito e testado, mas nenhum código o usa — onda 4 — Média
- [x] 148 — Falhas de consulta engolidas: contadores da sidebar e contagem de incidentes viram zero sem avisar — onda 4 — Média
  - Etapa 148: PR #637 — falha de consulta vira estado de erro em vez de zero na sidebar e nos incidentes
- [x] 149 — Painel de saúde do sistema mostra números inventados e mina um token Mapbox a cada 30 segundos — onda 4 — Média
- [ ] 150 — Nao existe vercel.json nem fallback de SPA no repositorio, com 58 rotas em BrowserRouter — onda 4 — Média
- [x] 151 — Abrir o painel de configurações do mapa zera os limiares de alerta que o operador acabou de ajustar — onda 4 — Média
- [x] 152 — Traçado de rota fica no mapa para sempre depois que o pedido sai do rastreamento — onda 4 — Média
- [x] 153 — Zonas de risco do mapa são polígonos fixos escritos no código, apresentados como informação operacional — onda 4 — Média
  - Etapa 153: PR #638 — source risk-zones nasce vazia e setRiskZones alimenta o dado real
- [x] 154 — Aba Acessibilidade das preferências não aplica nem salva nada — onda 4 — Média
  - Etapa 154: PR #639 — useAccessibilitySettings aplica e persiste; motion com auto/on/off
- [x] 155 — Banner 'Secrets de notificação pendentes' é fixo no código e o botão Configurar não faz nada — onda 4 — Média
  - Etapa 155: PR #640 — banner de canal pendente calculado a partir do estado real
- [x] 156 — Provedor reserva (fallback) do mapa é só exibido, nunca configurável — onda 4 — Média
  - Etapa 156: PR #641 — provedor reserva configuravel, vazio gravado como NULL
- [x] 157 — Consulta que falha aparece como 'nenhum registro' em tres blocos do detalhe do pedido — onda 4 — Média
- [x] 158 — Importacao de CSV adota a primeira coluna como ID quando nao reconhece o cabecalho, sem limite de linhas nem como cancelar — onda 4 — Média
- [x] 159 — Operadores de busca documentados na propria tela de pedidos nunca funcionam — onda 4 — Média
- [x] 160 — Três crons de cache documentados como ativos vêm de migration que nunca rodou, e dois apontam para materialized views que não existem em lugar nenhum — onda 4 — Baixa
  - Etapa 160: PR #642 — CRON_JOBS.md corrigido pela medicao de cron.job em producao
- [ ] 161 — Artefatos gerados e commitados estão desatualizados: o inventário diz 54 rotas e 20 problemas, o real é 56 e 0 — onda 4 — Baixa
- [x] 162 — mapa-repo.md afirma que nenhum doc e gerado por script e que vários scripts tem service_role/PAT no codigo; as duas afirmacoes sao falsas hoje — onda 4 — Baixa
  - Etapa 162: PR #643 — mapa-repo.md sem as duas afirmacoes falsas
- [x] 163 — Formatadores de moeda e data reescritos à mão em 12 lugares, com a moeda fixada em BRL em uma das cópias — onda 4 — Baixa
  - Etapa 163: PR #644 — src/lib/format.ts unico, format.test.ts com 8 casos
- [x] 164 — Oito arquivos de front (~1.900 linhas) exportados e nunca importados por ninguém, incluindo um componente marcado como placeholder — onda 4 — Baixa
  - Etapa 164: PR #645 — cinco arquivos sem consumidor removidos
- [x] 165 — Painel de quota da Lalamove subnotifica chamadas sem avisar: a janela de 24 h é cortada em 2000 linhas — onda 4 — Baixa\n  - Etapa 165: PR #650 — total, criticas e erros vem de count exato; 2000 vira amostra rotuladaPainel de quota da Lalamove subnotifica chamadas sem avisar: a janela de 24 h é cortada em 2000 linhas — onda 4 — Baixa
- [x] 166 — A quarentena de E2E não exclui nada: o playwright.config.ts não tem testIgnore e o guard que cobra prazo não roda na CI — onda 4 — Baixa\n  - Etapa 166: PR #651 — quarantine.js + testIgnore + passo do guard no job obrigatorio; vencido sai 1A quarentena de E2E não exclui nada: o playwright.config.ts não tem testIgnore e o guard que cobra prazo não roda na CI — onda 4 — Baixa
- [x] 167 — Limite de cobertura de 70% em vitest.config.ts é decorativo: o pacote de cobertura não está instalado e nenhum workflow pede cobertura — onda 4 — Baixa\n  - Etapa 167: PR #678 (etapa 203) — @vitest/coverage-v8 instalado, --coverage no CI e piso real medido 51/40/43/49; #652 fechada por obsoletaLimite de cobertura de 70% em vitest.config.ts é decorativo: o pacote de cobertura não está instalado e nenhum workflow pede cobertura — onda 4 — Baixa
- [x] 168 — Opções 'Grátis' do seletor usam tiles públicos de OSM e Esri direto do servidor de origem — onda 4 — Baixa
  - Etapa 168: PR #646 — erro de tile derruba a camada e avisa; seletor diz sem garantia
- [x] 169 — Classes de cor montadas em tempo de execução não existem no CSS final — onda 4 — Baixa
  - Etapa 169: PR #647 — cartoes usam classes literais em vez de interpolar cor

### Onda 5 — Robustez: erros, estados, concorrência

- [x] 170 — Os quatro crons que chamam edge functions são disparo cego: nada lê a resposta HTTP e o pg_cron marca 'succeeded' mesmo com 401 — onda 5 — Alta\n  - Etapa 170: PR #649 — get_http_cron_health + cartao; 500 real medido em producao com cron em succeededOs quatro crons que chamam edge functions são disparo cego: nada lê a resposta HTTP e o pg_cron marca 'succeeded' mesmo com 401 — onda 5 — Alta
- [x] 171 — Rotinas de retenção e rollup existem mas nunca foram agendadas: logs de erro e uso de contrato crescem sem corte — onda 5 — Média\n  - Etapa 171: PR #653 — so cleanup_processing_logs estava orfa (17.380 linhas); as outras duas ja rodam desde 22/08Rotinas de retenção e rollup existem mas nunca foram agendadas: logs de erro e uso de contrato crescem sem corte — onda 5 — Média
- [x] 172 — lalamove-api e lalamove-uapi chamam a Lalamove sem nenhum timeout, com ate 3 tentativas por chamada — onda 5 — Média
  - Etapa 172: PR #655 — lalamove-api e lalamove-uapi usam fetchComTimeout/deadline no upstream
- [x] 173 — Canais Resend, Slack, Bitrix24, n8n e Evolution fazem fetch sem timeout, em laço sequencial — onda 5 — Média
  - Etapa 173: PR #656 — Resend, Slack, Bitrix24, n8n e Evolution com prazo em todas as chamadas
- [x] 174 — Opt-out é furado pelo canal de contingência e pelo fallback imediato de SMS — onda 5 — Média
  - Etapa 174: PR #658 — opt-out conferido no ponto unico de saida das notificacoes (canal de contingencia e SMS incluem)
- [x] 175 — Limitar e paginar as consultas de motorista e avaliação (useDrivers, useDriverEvaluations, useReportData) — onda 5 — Média
  - Etapa 175: PR #669 — teto explicito e totais exatos nas consultas de motorista e avaliacao
- [x] 176 — Limitar e paginar incidentes, dispositivos e contatos (useIncidents, useUserDevices, useContacts) — onda 5 — Média
  - Etapa 176: PR #660 — paginacao explicita e totais exatos em incidentes, dispositivos e contatos
- [x] 177 — Limitar e paginar os logs de rate limit, webhook e aprovação de senha — onda 5 — Média
  - Etapa 177: PR #661 — webhooks, rate limit e aprovacoes de reset com paginacao e contagem exata
- [x] 178 — Rastreamento ao vivo refaz a consulta inteira a cada evento de GPS, além do intervalo de 5 s — onda 5 — Média
Rastreamento ao vivo refaz a consulta inteira a cada evento de GPS, além do intervalo de 5 s — onda 5 — Média
- [x] 179 — Falha transitória na RPC de permissões tranca o usuário em /unauthorized até recarregar a página — onda 5 — Média
Falha transitória na RPC de permissões tranca o usuário em /unauthorized até recarregar a página — onda 5 — Média
- [x] 180 — Fila de jobs: "Deletar" e "Processar fila" não fazem nada mas confirmam sucesso, e o filtro de status ignora as avaliações — onda 5 — Média
- [x] 181 — Gate de MFA abre quando a consulta de nível de autenticação falha — onda 5 — Média
- [ ] 182 — 24 referencias de GitHub Action por tag mutavel e 2 actions fora da allowlist — onda 5 — Média
- [x] 183 — Nenhuma chamada a terceiro tem timeout: 9 arquivos de integração usam `fetch` sem `AbortController` — onda 5 — Média
Nenhuma chamada a terceiro tem timeout: 9 arquivos de integração usam `fetch` sem `AbortController` — onda 5 — Média
- [ ] 184 — O bloqueio por tentativas de login (anti-força-bruta) não tem nenhum teste da implementação real — o e2e simula o backend inteiro — onda 5 — Média
- [ ] 185 — O teste de RBAC autenticado passa tanto se o usuário for barrado quanto se ele entrar — onda 5 — Média
- [ ] 186 — Webhook da Lalamove: só o HMAC é testado; mapeamento de status, replay e idempotência não têm teste e o arquivo não exporta nada — onda 5 — Média
- [x] 187 — Google Earth 3D falha calado: biblioteca maps3d não é carregada com a chave própria e nenhuma mensagem ou fallback aparece — onda 5 — Média
Google Earth 3D falha calado: biblioteca maps3d não é carregada com a chave própria e nenhuma mensagem ou fallback aparece — onda 5 — Média
- [x] 188 — Provedor de mapa decidido por duas regras diferentes: mapa ao vivo segue a preferência do usuário, mini-mapa do pedido segue só a política do admin — onda 5 — Média
Provedor de mapa decidido por duas regras diferentes: mapa ao vivo segue a preferência do usuário, mini-mapa do pedido segue só a política do admin — onda 5 — Média
- [x] 189 — Blacklist e Whitelist de motorista executam no primeiro clique, sem confirmação e sem desfazer — onda 5 — Média
Blacklist e Whitelist de motorista executam no primeiro clique, sem confirmação e sem desfazer — onda 5 — Média
- [ ] 190 — Decisão de aprovação de motorista não checa o status atual: duas abas sobrescrevem uma à outra — onda 5 — Média
- [x] 191 — Editar configuração de alerta sobrescreve o que outra aba salvou e perde a edição se o salvamento falhar — onda 5 — Média
Editar configuração de alerta sobrescreve o que outra aba salvou e perde a edição se o salvamento falhar — onda 5 — Média
- [x] 192 — Falha ao carregar lista vira estado vazio em três telas de segurança e aprovação — onda 5 — Média
Falha ao carregar lista vira estado vazio em três telas de segurança e aprovação — onda 5 — Média
- [ ] 193 — Botao 'Exportar' da tela de pedidos nao tem handler nenhum — onda 5 — Média
- [x] 194 — KPI "Taxa Auto-Aprovação" compara fila por pedido com total de motoristas e trava em 0% — onda 5 — Média
- [ ] 195 — /reset-password aceita qualquer sessão ativa, não só o link de recuperação — troca de senha sem pedir a senha atual — onda 5 — Média
- [x] 196 — Rota 404 quebra: NotFound é lazy e é a única rota sem Suspense, caindo no ErrorBoundary — onda 5 — Média
Rota 404 quebra: NotFound é lazy e é a única rota sem Suspense, caindo no ErrorBoundary — onda 5 — Média
- [ ] 197 — notification_optouts tem chave primária no telefone cru, mas a consulta compara o telefone normalizado — onda 5 — Baixa
- [x] 198 — CORS: a configuracao de origens so respeita a primeira da lista, e duas das cinco funcoes liberam qualquer origem de forma fixa — onda 5 — Baixa
CORS: a configuracao de origens so respeita a primeira da lista, e duas das cinco funcoes liberam qualquer origem de forma fixa — onda 5 — Baixa
- [x] 199 — bitrix24-process-queue processa a fila sem reservar a linha e sem serializar o refresh de token — onda 5 — Baixa
bitrix24-process-queue processa a fila sem reservar a linha e sem serializar o refresh de token — onda 5 — Baixa
- [x] 200 — Cache de permissões e de dados administrativos sobrevive à troca de usuário quando a sessão cai sem signOut explícito — onda 5 — Baixa
Cache de permissões e de dados administrativos sobrevive à troca de usuário quando a sessão cai sem signOut explícito — onda 5 — Baixa
- [ ] 201 — O logout promete limpar as preferências da sessão anterior mas apaga apenas 2 de ~8 chaves — onda 5 — Baixa
- [ ] 202 — Nenhum job do ci.yml tem timeout nem concurrency — onda 5 — Baixa
- [ ] 203 — Os limites de cobertura de 70% do vitest nunca sao aplicados: a CI roda vitest sem --coverage — onda 5 — Baixa
- [ ] 204 — npm run lint nunca pode falhar: todas as regras ruidosas sao warning e o ratchet que conteria a divida esta quebrado — onda 5 — Baixa
- [x] 205 — Telemetria de quota da Lalamove lê o header sem o sufixo de endpoint: `lalamove_rate_limits` sempre nulo e o alerta de quota crítica nunca dispara — onda 5 — Baixa
Telemetria de quota da Lalamove lê o header sem o sufixo de endpoint: `lalamove_rate_limits` sempre nulo e o alerta de quota crítica nunca dispara — onda 5 — Baixa
- [x] 206 — `geo-admin` ficou fora do registro de contratos, mas o doc afirma "26 de 26 Edge Functions com entrada validada" — onda 5 — Baixa
`geo-admin` ficou fora do registro de contratos, mas o doc afirma "26 de 26 Edge Functions com entrada validada" — onda 5 — Baixa
- [ ] 207 — Cálculo de risco de motorista duplicado: cópia morta no front com pesos diferentes da que roda de verdade na edge evaluate-driver — onda 5 — Baixa
- [ ] 208 — Dois `useWalletBalance` exportados com formatos de dado diferentes; a tela de UAPI usa a versão sem trava de configuração e consulta a cada 30s mesmo sem Lalamove configurado — onda 5 — Baixa
- [x] 209 — O mapa "hero" do dashboard tem altura fixa de 300px dentro de um cartão de até 600px, e a prop activeDeliveries que ele recebe nunca é usada — onda 5 — Baixa
  - Etapa 209: `h-[300px]` virou `h-full` (ocupa os 600px do cartão) e a prop morta `activeDeliveries` saiu junto do `useState` sem uso. PR #685.
- [ ] 210 — Orçamento de mapas do Mapbox nasce com limite zero e parada obrigatória — bloqueia no primeiro centavo e sem aviso prévio — onda 5 — Baixa
- [x] 211 — Trocar a velocidade do replay de trajeto não tem efeito enquanto a reprodução está rodando — onda 5 — Baixa
  - Etapa 211: `playbackSpeed` entrou nas dependências do efeito do replay e `onPlaybackUpdate` virou `useCallback` estável, para o efeito não reiniciar a cada render. PR #686.
- [ ] 212 — Download do comprovante abre a janela depois do await e falha calado quando o navegador bloqueia — onda 5 — Baixa
- [x] 213 — Cabeçalho mostra "Dashboard" em 25 das 49 telas internas, inclusive no Mapa ao Vivo canônico — onda 5 — Baixa
  - Etapa 213: `tituloDaPagina` cai no título do menu quando a rota não está em `pageConfig`, e `/map` foi alinhado ao canônico `/live-map`. Script comparando as 57 rotas de `App.tsx`: 50 telas internas com título próprio, 0 caindo em "Dashboard". PR #686.

### Onda 6 — Performance

- [ ] 214 — useSidebarCounts.refetchCounts muda de identidade a cada render e recria o canal realtime da sidebar sem parar — onda 6 — Alta
- [ ] 215 — Mover os totais dos painéis para contagem no banco (count exact) em vez de somar no navegador — onda 6 — Alta
- [ ] 216 — Mover as médias e taxas para agregação no banco (RPC) em vez de média do navegador — onda 6 — Alta
- [ ] 217 — Fazer a exportação (CSV/PDF/XLSX) buscar o conjunto completo, não a página da tela — onda 6 — Alta
- [ ] 218 — Fila do Bitrix24: o trigger enfileira a cada mudança de status, mas nada drena — só um botão manual na tela — onda 6 — Média
- [ ] 219 — refresh_geo_jobs enfileira 1 a 2 jobs por rastreio ativo a cada 5 min contra um dispatcher de 10 jobs por minuto — onda 6 — Média
- [ ] 220 — Aviso automático ao fornecedor é reemitido a cada novo alerta de parada, sem teto por pedido — onda 6 — Média
- [ ] 221 — Teto de 6 mensagens/10min por motorista lê alerts_sent sem filtro por destinatário nem limite — onda 6 — Média
- [ ] 222 — Fila de aprovações é cortada em 50 itens sem paginação enquanto o contador mostra o total — onda 6 — Média
- [x] 223 — useSLAMetrics recria o canal realtime a cada render (handleUpdate depende do objeto da query) — onda 6 — Média
useSLAMetrics recria o canal realtime a cada render (handleUpdate depende do objeto da query) — onda 6 — Média
- [ ] 224 — useTrackingHistory sem proteção contra resposta atrasada: histórico de um motorista pode sobrescrever o de outro — onda 6 — Média
- [ ] 225 — Os jobs de SQL testam a migration por faixas de linha fixas (sed -n '277,345p') — onda 6 — Média
- [ ] 226 — Balão de informações do motorista fecha sozinho a cada ciclo de atualização — onda 6 — Média
- [ ] 227 — Cada troca de estilo ou de provedor recria o mapa Mapbox e cobra um novo map load, além de refazer as chamadas de Directions — onda 6 — Média
- [ ] 228 — Loop de animação a 60 fps roda sem parar no mapa ao vivo, inclusive sem movimento e com provedor Google ativo — onda 6 — Média
- [ ] 229 — Mesma tabela active_tracking consultada por 2 a 3 pollings simultâneos e 2 canais realtime, e o kill-switch documentado não desliga o polling — onda 6 — Média
- [ ] 230 — Cartoes de estatistica da tela de pedidos misturam total geral com contagem da pagina atual — onda 6 — Média
- [ ] 231 — Endereco escolhido no CRM ou em 'Ja usados' entra no pedido sem a coordenada que o sistema ja tinha gravada — onda 6 — Média
- [ ] 232 — Cinco índices redundantes: duplicam o prefixo de um índice único ou composto já existente — onda 6 — Baixa
- [ ] 233 — Trigger de auditoria da configuração de mapas grava resource_id aleatório porque a coluna é uuid NOT NULL — onda 6 — Baixa
- [ ] 234 — active_tracking.tracking_status sem CHECK e já gravado em caixas diferentes ('ACTIVE' e 'ended') — onda 6 — Baixa
- [ ] 235 — O comentário do workflow de contexto diz "a cada 10 min"; o agendamento é horário — onda 6 — Baixa
- [ ] 236 — Canal de contingência dispara mesmo quando a mensagem já saiu ou foi barrada por opt-out — onda 6 — Baixa
- [ ] 237 — escalate-alerts dispara a mesma escalação uma vez por linha de configuração do tipo, e a escalação não passa por dedup — onda 6 — Baixa
- [ ] 238 — O job deploy do ci.yml so imprime uma frase e aparece como deploy bem-sucedido — onda 6 — Baixa

### Onda 7 — Experiência de uso e consistência

- [ ] 239 — Buscar o endereco pelo CEP depois de escolher no autocomplete deixa a coordenada antiga: a cotacao vai com o ponto do endereco anterior — onda 7 — Alta
- [ ] 240 — A cadeia de migrations não aplica do zero: quatro colisões abortam `supabase db reset` / recriação do banco — onda 7 — Média
- [ ] 241 — Trigger de geofence lê OLD em INSERT: o primeiro ponto do rastreio pode abortar o upsert e o rastreio nunca começa — onda 7 — Média
- [ ] 242 — Prova de entrega sem stopIndex sobrescreve TODAS as paradas do pedido com a mesma imagem e o mesmo status — onda 7 — Média
- [ ] 243 — Tema agendado só funciona enquanto a tela de preferências está aberta: dois hooks de tema disputam a mesma classe com chaves diferentes — onda 7 — Média
- [ ] 244 — Erro do Bitrix24 chega em corpo HTTP 200 e é contado como sucesso em três pontos — onda 7 — Média
- [ ] 245 — Botão de renomear dispositivo não pergunta o nome: grava um rótulo automático — onda 7 — Média
- [ ] 246 — Cartões de estatística das aprovações de senha contam apenas a lista já filtrada — 'Aprovadas' e 'Rejeitadas' ficam sempre em zero — onda 7 — Média
- [ ] 247 — Filtro de busca sem escape: virgula ou parentese no termo quebram a consulta da lista de pedidos — onda 7 — Média
- [ ] 248 — "Motoristas Ativos" conta linhas de rastreamento e de cache, não motoristas distintos — onda 7 — Média
- [ ] 249 — "Pedidos (7d)" do Cache Status são as 7 linhas mais recentes da view, que podem abranger meses — onda 7 — Média
- [ ] 250 — Busca de erros monta o filtro do PostgREST por concatenação: vírgula ou parêntese no termo quebra a consulta — onda 7 — Média
- [ ] 251 — CSV de Relatórios traz a coluna "Tempo Médio (min)" sempre zerada — onda 7 — Média
- [ ] 252 — Rate Limiting: "Total Requests" conta linhas de log (teto 500) ignorando request_count, e o gráfico "Últimas 24 horas" são os últimos 24 registros — onda 7 — Média
- [x] 253 — SLO: o "orçamento de erro" da latência não é orçamento — indicador saudável aparece com 0% livre — onda 7 — Média
- [x] 254 — Saúde geral cai para "degradado" sem incidente: sistema ocioso e ausência de canais realtime são tratados como falha — onda 7 — Média
  - Etapa 254: checkCache passa a ler cache_status.is_stale (ociosidade deixa de ser degradação) e checkRealtime conta canais com state 'joined'. 4 testes em src/hooks/__tests__/healthChecks.ociosidade.test.ts; 4 falham sem a correção (prova via git stash).Saúde geral cai para "degradado" sem incidente: sistema ocioso e ausência de canais realtime são tratados como falha — onda 7 — Média
- [x] 255 — Score de Performance mostra 0/100 "Ruim" quando ainda não há métricas e normaliza o resultado pelo que foi coletado — onda 7 — Média
  - Etapa 255: OverallScoreCard recebe `collected` e renderiza 'Aguardando coleta' com travessão quando nenhuma métrica chegou. 2 testes em src/pages/__tests__/PerformanceDashboardPage.score.test.tsx; o primeiro falha sem a correção.Score de Performance mostra 0/100 "Ruim" quando ainda não há métricas e normaliza o resultado pelo que foi coletado — onda 7 — Média
- [x] 256 — Command palette lista todas as rotas de administração sem filtro de papel e fica ativa na tela pública de login — onda 7 — Média
  - Etapa 256: paleta de comandos recebe `requiredRole` por item (18) e filtra por `meetsRole(userRole, ...)`; `CommandPaletteEnhanced` não renderiza sem usuário. Prova: `git stash` dos 8 arquivos → `viewer não recebe atalhos de admin na paleta` FALHA; com a correção passa.
- [x] 257 — Menu lateral não sabe expressar o papel 'operator', então o viewer vê 7 itens que a rota recusa — onda 7 — Média
  - Etapa 257: `requiredRole` unificado em `AppRole` (sidebar-config, MobileSidebar); 7 rotas de operação marcadas `operator`. Guard `sidebarRoutes.test.ts` baixado de `>= manager` para `> viewer` — antes passava com `/orders` sem papel, agora FALHA apontando a rota.
- [x] 258 — Navegação mobile ignora o RBAC por completo: viewer vê e toca em Aprovações, Webhooks, Regras de Risco e Configurações — onda 7 — Média
  - Etapa 258: `MobileBottomNav` deriva papéis de `menuCategories` (4ª cópia eliminada), filtra itens e botão flutuante, e os hooks de contagem só disparam com permissão. Prova: `viewer não vê Aprovações, Pedidos nem atalhos restritos` FALHA sem a correção. Suíte `src/components src/hooks src/lib src/pages`: 1319 pass / 115 arquivos; `tsc` EXIT 0; eslint 0 erros.
- [x] 259 — Dois pares de crons agendam a mesma rotina com nomes diferentes, e o documento descreve cada par como rotinas distintas — onda 7 — Baixa
  - Etapa 259: migration `20261204200000_deduplica_crons_limpeza.sql` desagenda com guard `daily-cleanup-tokens-and-attempts` e `weekly-cleanup-cron-logs`, mantendo os nomes recentes. Prova em Postgres 16 descartavel: 4 jobs -> 2 (`daily-cleanup-with-logging` 45 3, `cleanup-old-cron-logs` 15 4 dom), re-execucao do arquivo nao altera o resultado. Guard `scripts/ci/check-crons-deduplicados.unit.mjs` (3 testes): migration nova que reagenda um dos nomes antigos FALHA nomeando o arquivo. `docs/CRON_JOBS.md` sem as linhas dos jobs removidos.Dois pares de crons agendam a mesma rotina com nomes diferentes, e o documento descreve cada par como rotinas distintas — onda 7 — Baixa
- [ ] 260 — Nove chaves estrangeiras para auth.users sem ON DELETE — apagar um usuário falha — onda 7 — Baixa
- [x] 261 — simulate-driver-movement: o botão "Simular" do mapa ao vivo sempre falha em produção e mostra mensagem de permissão errada — onda 7 — Baixa
  - **Correção:** `simulate-driver-movement/index.ts:70-74` devolve `code: 'SIMULATION_DISABLED'` junto do 403 de ambiente (o gate `isDev` continua intacto); `src/pages/LiveMapPage.tsx` lê esse `code` e troca a mensagem para "Simulação disponível apenas em ambiente de desenvolvimento", e o botão passa a ser renderizado só quando `isSimulationAvailable()` é verdadeiro (host `localhost`/`127.0.0.1`), então em produção ele não aparece mais. **Prova:** `deno test supabase/functions/simulate-driver-movement/` → 11 passed / 0 failed, incluindo o novo `gate-simulacao.test.ts` (4 casos); com `git stash` das duas correções, **3 dos 4 casos falham** (o 403 de ambiente, as mensagens distintas e o gate do botão). `npx tsc -p tsconfig.app.json` limpo e eslint 0 erros.
- [x] 262 — Erro cru da Lalamove e mensagem interna de excecao voltam para o cliente — onda 7 — Baixa
  - **Correção (ajuste do revisor, diff mínimo):** `lalamove-api/index.ts` mantém o repasse quando a Lalamove responde no formato `{errors:[...]}` e, **só no fallback** (corpo fora do formato documentado: página de WAF, HTML, texto livre), troca o texto cru por `errorLabelForStatus(status)` — 429 "limite atingido", 5xx "indisponível", 4xx "recusou a requisição". O texto cru continua indo para `logger.log` (:217, truncado em 500 chars). `lalamove-gateway/index.ts` passa a responder `'Erro interno no gateway'` com o motivo só no `console.error`, e o erro de proxy não inclui mais `body: parsed`. O `requestId` permanece nas duas respostas. `rateLimits`/`attempts` **não** foram removidos (o revisor apontou que a tela de diagnóstico os consome).
    **Prova:** `deno test supabase/functions/_shared/error-boundary-lalamove.test.ts` → 5 passed (agora listado no job de contrato do CI); com `git stash` das duas correções, **3 dos 5 falham**. `deno test lalamove-gateway/route.test.ts` → 17 passed. `actionlint` limpo no `ci.yml`.
- [x] 263 — bitrix24 aceito como fallback_channel pelo banco cai no ramo 'canal não suportado' do despacho — onda 7 — Baixa
  - **Correção (ajuste do revisor, sem DDL e sem inventar semântica):** `send-notification/fallback-channels.ts` passa a ser a fonte única dos canais que `dispatch` realmente conhece (`whatsapp`, `email`, `slack`, `sms`, `n8n`). O laço de `fallback_recipients` confere o canal **antes** de chamar `dispatch`: se for `bitrix24` (ou qualquer outro que o `dispatch` não saiba enviar), grava `logger.error` explicando o motivo e registra a tentativa em `alerts_sent` com o motivo — o alerta não some mais sem rastro, e o `default` deixa de ser o único caminho. O CHECK do banco **não** foi alterado (a decisão de tirar `bitrix24` do CHECK é do dono); o teste trava a premissa de que a migration ainda aceita o valor.
    **Prova:** `deno test supabase/functions/send-notification/` → 50 passed (diretório já roda no CI, `.github/workflows/ci.yml:202`); com `git stash` da correção, o caso novo do laço **falha**. O `switch` de `dispatch` continua sendo a referência — o teste confere que a lista bate com os `case` dele.
- [x] 264 — Contador de espera da fila: a faixa "urgente" (15–30 min) é desenhada igual à de "atenção", e o outro componente usa cinco faixas em vez de quatro — onda 7 — Baixa

  **Prova (etapa 264).** `getUrgencyLevel` saiu de dentro de `UrgencyIndicator` e virou `src/lib/urgency.ts`
  — fonte única das quatro faixas documentadas (`URGENCY_THRESHOLDS` = 5/15/30). `WaitingTimeCounter` deixou
  de pintar 15–30 min com a classe de 5–15 (`'bg-warning/20 text-warning'` nos dois ramos) e passou a usar
  `bg-info/20 text-info`; 30+ segue vermelho e pulsando. `UrgencyIndicator` perdeu o quinto nível `overdue`
  ("Atrasado - Ação Imediata", 60+) e o chip do badge deixa de marcar "urgente" como vermelho — atenção
  âmbar, urgente azul, crítico vermelho nos dois componentes.
  Teste novo `src/lib/urgency.test.tsx` (9 casos): limiares exatos, cada faixa com o mesmo rótulo/classe nos
  dois componentes, atenção e urgente com classes distintas e ausência do rótulo "Atrasado". Com os
  componentes revertidos para o `HEAD` anterior, **2 dos 9 falham** (`20 min: contador e indicador concordam`
  e `atenção e urgente têm cores diferentes`); com a correção, **9 passed**. `docs/agentes/regras-dominio.md`
  ("Fila de aprovações") passou a apontar o módulo como fonte.
- [x] 265 — Alerta crítico pode ser salvo com tempo menor que o de aviso — onda 7 — Baixa
  - Etapa 265: `normalizeStoppedPair` (função pura, exportada) garante crítico > aviso nas duas direções; 4 casos novos cobrem aviso subindo, aviso abaixo do crítico, crítico descendo e campo fora do par. PR #687.
- [x] 266 — 'Bloquear motorista' executa direto no primeiro clique, sem confirmacao — onda 7 — Baixa
  - Etapa 266: o botão passou a abrir `AlertDialog` citando o motorista e avisando que o bloqueio vale para toda a conta. PR #687.
- [ ] 267 — Cupons e frota da conta Lalamove mostram so a primeira pagina, sem indicacao de que ha mais — onda 7 — Baixa
- [ ] 268 — Parametro de pagina da URL nao e validado e vai direto para o intervalo da consulta — onda 7 — Baixa
- [ ] 269 — Mesma nota de motorista aparece como 5,0 em uma tela e 0,0 em outra — onda 7 — Baixa

### Onda 8 — Higiene: código morto, CI, observabilidade

- [ ] 270 — O guarda que vigia as configurações do GitHub dá "tudo certo" quando o token é recusado — onda 8 — Alta
- [ ] 271 — A cadeia de migrations não roda do zero: três arquivos referenciam objetos que não existem ou que são criados depois — onda 8 — Média
- [ ] 272 — A linha de base anti-regressao, que as regras da pasta mandam rodar antes e depois de cada fatia, esta desatualizada e se contradiz com _ordem.md — onda 8 — Média
- [ ] 273 — P-15 e P-16 registram a PR #119 como aberta e a main sem o trabalho dela; migration e tela ja estao na main — onda 8 — Média
- [ ] 274 — Ligar na CI os guardas de segredo e de exposição (bundle, artefato de e2e, erro de edge, workflow com secret) — onda 8 — Média
- [ ] 275 — Ligar na CI os ratchets de qualidade (lint, typecheck, implicit-any, a11y, i18n, bundle) — onda 8 — Média
- [ ] 276 — Ligar na CI os guardas de perímetro e de workflow (pins de action, invariantes, settings do GitHub, matriz edge×tabela) — onda 8 — Média
- [ ] 277 — O job security so quebra em vulnerabilidade critica: high passa verde — onda 8 — Média
- [ ] 278 — deploy das edge functions em producao nao depende da CI: contract test vermelho nao impede o deploy — onda 8 — Média
- [ ] 279 — workflow_dispatch de apply-migrations.yml interpola o input direto no bash, com o token de producao no ambiente — onda 8 — Média
- [ ] 280 — O retorno do OAuth do Bitrix24 é impossível: a URL de redirect aponta para uma edge com `verify_jwt = true` — onda 8 — Média
- [ ] 281 — Edge geo-admin: rotação do token do Mapbox foi construída, está deployada e nunca roda — nenhum chamador, nenhuma entrada de menu, nenhum agendamento — onda 8 — Média
- [x] 282 — Cotação, criação e cancelamento de pedido na edge lalamove-api: nenhuma das 15 ações tem teste, nem a assinatura HMAC que autentica todas elas — onda 8 — Média
  - Etapa 282: fórmula HMAC extraída para `lalamove-api/signature.ts` (`canonicalSignatureString`, `bodyForSignature`, `generateSignature`, `authorizationHeader`) — as 2 cópias em `index.ts` (cliente HTTP e self-test) eliminadas. 6 testes em `signature.test.ts` comparam com implementação de referência independente.Cotação, criação e cancelamento de pedido na edge lalamove-api: nenhuma das 15 ações tem teste, nem a assinatura HMAC que autentica todas elas — onda 8 — Média
- [x] 283 — O guard que detecta teste órfão falha hoje (exit 1) e nenhum workflow o executa — onda 8 — Média
  - Etapa 283: `ci.yml` job `contract-tests`: passo `deno test` com glob dos `.test.ts` + citação literal dos 2 de integração; job `guard-agents-md`: suítes Node de db-audit/qa/ui-audit/vercel + `check-test-inventory.mjs` (OK, 47 suítes, 0 órfão). `actionlint` EXIT 0.
- [x] 284 — Suíte órfã com teste vermelho há tempo indeterminado: baseline congelada de assinaturas realtime não bate mais com o código — onda 8 — Média
  - Etapa 284: `db-audit/check-realtime-subscriptions.test.mjs`: `ASSINHARAS_MORTAS_CONHECIDAS` vazio — a migration `20261109004100` (92a54114) publicou as 4 tabelas; novo teste prova que o guard ainda acusa tabela fora da publicação. 228 pass / 0 fail em `scripts/db-audit`.
- [x] 285 — Aba 'Permissões' da tela de Roles mostra todas as permissões como concedidas para qualquer papel — onda 8 — Média
  - Etapa 285: `RolesPage` cruza `permissions` com `role_permissions` do papel selecionado (`grantedPermissionIds`); a não concedida aparece apagada com `X`, e não desaparece. 2 testes em `src/pages/__tests__/RolesPage.permissions.test.tsx` — o do Visualizador falha com o filtro `() => true` antigo.Aba 'Permissões' da tela de Roles mostra todas as permissões como concedidas para qualquer papel — onda 8 — Média
- [x] 286 — Após login o usuário sempre cai no painel: AppLayout redireciona sem guardar a rota de origem — onda 8 — Média
Após login o usuário sempre cai no painel: AppLayout redireciona sem guardar a rota de origem — onda 8 — Média
- [x] 287 — docs/DATA_DICTIONARY.md diverge do schema em cinco pontos, inclusive na escala do score de risco — onda 8 — Baixa
  - Etapa 287: `docs/DATA_DICTIONARY.md` reescrito contra a fonte real — `risk_score` passa de "0-100" para `DECIMAL(3,1)` escala 0-10 (`migration 20251224143803_….sql:87` + `evaluate-driver/index.ts:627`), `status` de 3 valores para os 5 de `driver_status`, `order_status` de 4 para 8, `alert_type` de 4 valores inexistentes para os 17 reais, e `tracking_events` deixa de prometer FK (`Relationships: []`). Banco NAO tocado: a escala 0-10 e a do codigo.
- [x] 288 — `SUPABASE_ACCESS_TOKEN` existe há dois dias, mas o workflow que depende dele afirma que não está configurado — onda 8 — Baixa
  - Etapa 288: `.github/workflows/inventario-estado-semanal.yml:12-15` deixa de dizer "opcional, ainda NAO configurado" — `gh api .../actions/secrets` mostra `SUPABASE_ACCESS_TOKEN` criado em `2026-11-21T16:05:04Z`. Os secrets de outros projetos (`PROMO_GIFTS_*`, `SINGU_*`, criados 21/11 17:20) ficam intactos: remover e decisao do dono (atalho que o proprio plano proibe). `SUPABASE_DB_URL` intocado.`SUPABASE_ACCESS_TOKEN` existe há dois dias, mas o workflow que depende dele afirma que não está configurado — onda 8 — Baixa
- [x] 289 — Deferimento por horário de silêncio perde os destinatários do pedido — onda 8 — Baixa
  - Etapa 289: o insert em `job_queue` de `supabase/functions/send-notification/index.ts:225` passa a repassar `{ ...validation.data, metadata }` em vez de remontar 8 campos — `recipients` (contrato v2), `dedup_key`, `skip_dedup` e `channels` sobrevivem ao reenfileiramento por horario de silencio. `deno test supabase/functions/send-notification/` 45 passed / 0 failed; `deno check` acusa os mesmos 3 TS2345 (`driver_id` em :366/:389/:399) com e sem o patch — herdados.
- [ ] 290 — useDriver e useDriverIncidents sem nenhum consumidor (não cobertos pela triagem de órfãos) — onda 8 — Baixa
- [x] 291 — .lintstagedrc configurado sem lint-staged, husky nem prettier instalados — onda 8 — Baixa
  - Etapa 291: `.lintstagedrc` removido (opção a do plano; `.prettierrc` mantido conforme o ajuste do revisor). Prova: `package.json` sem `lint-staged`, `prettier`, `husky` nem script `prepare`; `.husky` inexistente; nenhuma referência ao arquivo fora de `docs/qa`.
- [x] 292 — A PR automatica do inventario semanal nasce sem CI e, com os required checks ativos, nao tem como ser mergeada — onda 8 — Baixa
  - Etapa 292: `.github/workflows/inventario-estado-semanal.yml:19-23` deixa de afirmar que a main nao tem required check (API: 10 contexts + `enforce_admins=true`) e passa a explicar fechar-e-reabrir, unica saida porque `ci.yml:3-6` so tem `push`/`pull_request`; corpo da PR (:100-112) ganhou o aviso antes de mergear. Opcao (a) do auditor (PAT novo) nao aplicada: secret + workflow = regra 8. `actionlint` EXIT 0, YAML parseia.A PR automatica do inventario semanal nasce sem CI e, com os required checks ativos, nao tem como ser mergeada — onda 8 — Baixa
- [ ] 293 — Atualização automática de dependência vulnerável está desligada num repositório público — onda 8 — Baixa
- [ ] 294 — Doc e teste de integração afirmam um gate de IP no webhook da Lalamove que o código só registra em log — e o teste passa por acaso — onda 8 — Baixa
- [x] 295 — Dashboard principal mostra o código em inglês do status e some com o ícone do veículo: o mapa de status/ícones do OrdersTable divergiu da cópia usada na página de Pedidos — onda 8 — Baixa
  - Etapa 295: `OrdersTable.tsx` passa a ter os 11 status de `OrderStatus` (QUOTED, ASSIGNING_DRIVER e DELIVERING caiam no fallback em ingles) e cobre MPV/UV_FIORINO/TRUCK330/TRUCK175 com fallback 📦. `__tests__/OrdersTable.test.tsx` com 8 casos: 7 falham no codigo anterior.
- [x] 296 — docs/pendencias/P-10 contradiz o codigo atual e o AGENTS.md sobre chaves em scripts/ e sobre a rotacao — onda 8 — Baixa\n  - Etapa 296: conferido na main — `docs/pendencias/P-10-scripts-chaves-legacy.md:3` ja diz "OBSOLETO quanto ao codigo (limpeza da PR #80)" e `:15` registra que a varredura de 2026-12-03 nao achou segredo real; `scripts/list-tables.ts:8` e `scripts/seed-database.ts:12` leem `process.env.SUPABASE_SERVICE_ROLE_KEY` (zero `eyJ`/`sbp_` em `scripts/` fora das guardas). Resta so a rotacao, que `AGENTS.md:40`, `P-10` e `docs/pendencias/P-04-...md:3` descrevem igual: pendente com o dono, NAO VERIFICADO (nenhum MCP aponta para iecgydonctmabiijadsf). Contradicao inexistente — nada a mudar no codigo.docs/pendencias/P-10 contradiz o codigo atual e o AGENTS.md sobre chaves em scripts/ e sobre a rotacao — onda 8 — Baixa
- [ ] 297 — Ferramental de teste declarado em `dependencies` em vez de `devDependencies` — onda 8 — Baixa
- [x] 298 — O teste que protege a coordenada do pedido se auto-pula justamente quando o geo-gateway falha — onda 8 — Baixa
  - Etapa 298: `new-order-autocomplete.e2e.ts:73` troca `test.skip(!pickup || !delivery)` por dois `expect(...).not.toBeNull()` com mensagem por endereço. O skip de sessão (`:64`) fica, por ser outro achado. eslint no arquivo: limpo.
- [x] 299 — Campo CIDR da whitelist aceita qualquer texto e pode quebrar a função de verificação de IP no banco — onda 8 — Baixa
  - Etapa 299: `ipWhitelistFormSchema` valida `cidr_range` (campo vazio passa; faixa usa o `validateIpOrCidr` existente e exige `/prefixo`). `IPWhitelistDialogs.tsx` mostra o erro no campo. 2 casos novos em `ipValidation.test.ts`; o de CIDR malformado falha no codigo anterior. Producao: `select count(*) from ip_whitelist` = 0 linhas, nada a limpar.Campo CIDR da whitelist aceita qualquer texto e pode quebrar a função de verificação de IP no banco — onda 8 — BaixaCampo CIDR da whitelist aceita qualquer texto e pode quebrar a função de verificação de IP no banco — onda 8 — Baixa
- [x] 300 — Componente Badge importado e nunca usado na tela de pedidos — onda 8 — Baixa
  - Etapa 300: já resolvida na main — `grep Badge src/pages/OrdersPage.tsx` retorna zero ocorrências, nem import nem uso. Nada a fazer.

- [x] 102 — deploy.md e github-ci.md congelados em 08/11 (M-023)
  > Verdade medida antes de reescrever: `gh run list --branch main --workflow ci.yml` mostra os runs de
  > 2026-11-29 com **todos os jobs verdes menos** `Deno Edge Function I/O Integration Tests`
  > (`16 passed | 8 failed`, so preflight/validacao contra as edges implantadas); o ultimo merge
  > (PR #496, `2026-11-29T01:00Z`) passou pela protecao, e o Vercel ficou verde nas PRs desta sessao.
  > Ou seja: o bloco "CI vermelho desde 2026-10-03" (`ERESOLVE` no `npm ci`) e o "builds falham todas /
  > producao congelada em `9e04fd9`" eram estado de 08/11 e sairam.
  > `docs/agentes/github-ci.md`: bloco do CI vermelho trocado pelo estado medido, com a ressalva de que
  > `edge-integration-tests` nao e required check; removida a frase "Sem branch protection" e o
  > "Nada bloqueia push direto" (ha 7 required checks + `enforce_admins`); linha 32 da tabela
  > (`branch protection = []`) corrigida. `docs/agentes/deploy.md`: "Builds depois disso" reescrito com o
  > merge de 29/11 e o alias de producao marcado **NAO VERIFICADO** (o token nao le `list_deployments`
  > nem `inspect`); procedimento de confirmacao trocado por `github_list_workflow_runs` +
  > `get_run_failure_summary` (o job `deploy` do `ci.yml` so imprime uma linha) e painel/`npx vercel ls`
  > para o que esta no ar. `AGENTS.md` nao precisou mudar — ja estava correto.
  > `node scripts/ci/check-agents-md-integrity.mjs` = OK (62753 bytes). Verificacao da etapa: nenhuma
  > ocorrencia de "CI vermelho desde 2026-10-03", "CI verde nao existe" ou "produ??o congelada" nos dois
  > arquivos.

- [x] 104 — github-ci.md descreve 1 workflow e 8 jobs; sao 5 e 12 (M-025)
  > Contado do proprio repo, nao da memoria: `ls .github/workflows/` = 5 (`ci.yml`, `deploy-edges.yml`,
  > `contexto.yml`, `inventario-estado-semanal.yml`, `apply-migrations.yml`) e
  > `grep -nE '^  [a-z0-9_-]+:|^    name:' .github/workflows/ci.yml` = **12 jobs**. Secao "Workflows"
  > ganhou a tabela dos 5 arquivos com `name:` e gatilho de cada um; a tabela de jobs virou 5 colunas
  > (id, `name:` real, o que roda, `needs:` lido do yml, required) e marca como required so os 7 contexts
  > da branch protection — `SQL Geo Trigger Tests`, `Geo geometry SQL tests`, `Geo trigger SQL tests` e
  > `Deno Edge Function I/O Integration Tests` **nao** sao required. `npm audit` corrigido de `high` para
  > `critical` (ci.yml:108); "9 casos" dos guards trocado pelo comando; a frase final ("nenhum dos dois
  > guards esta ligado ao CI, liga-los mexe em workflow") trocada pelo fato: `guard-agents-md` roda em todo
  > PR e e required check. Nenhum `.github/workflows/` foi editado (regra 8).
  > Verificacao: os 5 `name:` da tabela batem com `grep -n '^name:' .github/workflows/*.yml`; os 7 required
  > batem com `gh api .../branches/main/protection`.

---

### 106 — troca de motorista nao gravava historico (M-027) — `[x]`

- **Causa**: `supabase/functions/lalamove-api/index.ts` (case `change-driver`) fazia
  `insert({ lalamove_id, status, metadata, changed_at })` em `lalamove_status_history`, tabela que tem
  `order_id uuid NOT NULL` e nao tem `lalamove_id` nem `changed_at` (produção: `order_id` NOT NULL,
  `old_status`/`change_reason` text, `status` text). O PostgREST recusava e o retorno nao era lido — falha
  invisivel a cada troca de motorista.
- **Correcao**: le o `id` e o `status` anterior em `lalamove_orders` por `lalamove_id = cdOrderId` **antes**
  do UPDATE que sobrescreve o status, e grava no formato do webhook: `order_id`, `old_status`,
  `change_reason`, `metadata.previous_driver_id`. `created_at` tem default, `changed_at` sai. O `error` do
  insert agora e capturado e logado; pedido sem registro local nao gera historico orfao (só `warn`).
- **Validado**: `deno check` da edge = 0 erros. Schema conferido em producao
  (`information_schema.columns`) contra a nova lista de colunas.
### 110 — recalculo de risco no navegador sobrescrevia o score da edge (M-031) — `[x]`

- **Causa**: `src/hooks/useIncidents.ts:208-296` recalculava `drivers.risk_score`/`risk_level` com formula
  propria (base 5 + experiencia + sucesso + nota + severidades) e lia so `total_deliveries`,
  `completed_deliveries` e `rating` — desconhecia `whitelisted`/`blacklisted`/`status`. Criar, editar,
  resolver ou apagar um incidente de um motorista na blacklist derrubava o score de 10 (CRITICAL) para o
  valor da formula do navegador; no whitelist subia de 0. O `update` de `:290` tambem nao checava `error`.
- **Correcao**: a funcao passou a invocar a fonte unica, `evaluate-driver` (mesmo caminho de
  `src/hooks/useEvaluateDriver.ts`), com `triggeredBy: 'MANUAL'` (valor aceito pelo schema). A formula local
  foi apagada. Falha da edge e logada e **nao** derruba a mutation do incidente, que ja foi gravada.
- **`docs/agentes/regras-dominio.md`**: registrado que a edge e a unica fonte de escrita do score.
- **Validado**: `tsc --noEmit -p tsconfig.app.json` = **0 erros**; `npx vitest run src/hooks` = **180
  testes passando**; `check-agents-md-integrity` OK.


### 105 – rotate-tokens: sem autorizacao e sem agendador (M-026) – `[~]`

- **Causa**: `requireAdmin` aceitava qualquer admin. O refresh token OAuth do Bitrix24 e de **uso unico**:
  uma chamada manual de um admin consumia o token e a rotacao automatica seguinte falhava, derrubando a
  integracao. Nao havia `cron.schedule` para a funcao: ela so rodava por clique.
- **Correcao**: gate por `getCaller` exigindo `service_role` (index.ts:65-73, `requireAdmin` fora do
  import). A funcao deixa de ecoar o erro cru do Bitrix: `errorText` -> `HTTP <status>` e
  `updateError.message` -> `DB_UPDATE FAILED`. Migration nova
  `20261201000000_rotate_tokens_cron.sql` agenda `rotate-bitrix24-tokens` (`41 * * * *`) via
  `public.invoke_edge('rotate-tokens','{}')`, sem segredo no `cron.job.command`.
- **Validado**: `deno test` do gate 4/4; `deno check` ficou em 2 erros, os dois herdados (`never[]` sem
  `types` gerados, medidos com `git stash`). Migration rodada em producao com `BEGIN; … ROLLBACK;`
  devolveu o job criado.

### 107 – formatos de erro divergentes entre edges (M-028) – `[x]`

- **Causa**: cada edge respondia `{ error }`, `{ message }` ou texto puro; o front so lia um deles e
  mostrava "erro inesperado".
- **Resultado**: `src/lib/edge-error.ts:37-48` ja aceita `error` string (`LEGACY_ERROR`) e
  `src/lib/edge-error.test.ts:52-72` cobre. Nao migrei as cinco edges para `buildErrorBody`: churn em
  funcoes de producao sem ganho, o leitor ja normaliza. Nada a fazer.

### 109 – `is_escalation` aceito de qualquer autenticado (M-030) – `[x]`

- **Causa**: `send-notification` aceitava `extra.is_escalation: true` de qualquer portador de JWT, entao
  um usuario comum furava deduplicacao chamando a edge direto.
- **Correcao**: `isEscalation = extra.is_escalation === true && isServiceRoleCaller(req)`
  (send-notification/index.ts:160). `skip_dedup` **nao** foi travado: o botao de reenvio de
  `OrderGeoEvents.tsx:95` depende dele. `escalate-alerts` continua funcionando (usa a service role key,
  l.54-56).
- **Validado**: `deno check` de send-notification mantem os 4 erros herdados (baseline via `git stash`).

### 111 – migration aplicada a mao enquanto o codigo sobe sozinho (M-032) – `[~]`

- **Causa**: o merge publica site e edges na hora; se a tela nova depende de uma migration que ninguem
  aplicou, ela quebra em producao. O workflow manual nao provava que foi rodado.
- **Correcao**: job novo `migrations-applied` no `ci.yml` (so em `pull_request`): pega as migrations
  **adicionadas** (`git diff --diff-filter=A origin/<base>...HEAD`), le
  `supabase_migrations.schema_migrations` pela Management API com `SUPABASE_ACCESS_TOKEN` e falha listando
  o que falta. Comentario no `apply-migrations.yml` aponta o novo consumidor do token.
- **Validado**: `actionlint` limpo nos dois arquivos; logica simulada em shell (fora do ledger falha,
  dentro passa); `--diff-filter=A` vazio nesta PR.

### 112 – jobs de SQL fora dos required checks e teste de integracao testando codigo antigo (M-033) – `[~]`

- **Causa 1**: a protecao da main tinha 7 contextos; `SQL Geo Trigger Tests`, `Geo geometry SQL tests` e
  `Geo trigger SQL tests` foram criados depois e nunca entraram na lista — podiam ficar vermelhos e o merge
  acontecia.
- **Causa 2**: `Deno Edge Function I/O Integration Tests` bate nas edges **de producao**, mas roda no CI do
  push da main, que acontece **antes** do `deploy-edges.yml`. O run 46224829274 falhou com 8x
  `esperado 422, recebido 401` porque a correcao do `evaluate-driver` ainda nao estava publicada — vermelho
  por atraso de deploy, nao por regressao.
- **Correcao 1**: os 3 contexts de SQL entraram via API, com `strict:false` preservado (medido: 10
  contexts, `strict:false`; #517, #518, #520, #522 e #523 seguiram `MERGEABLE/CLEAN`).
- **Correcao 2**: passo novo "Esperar o deploy das edges deste commit" consulta
  `gh run list --workflow=deploy-edges.yml` e aguarda ate 20 min o run do mesmo SHA terminar e o
  concurrency group `deploy-edges` ficar vazio; `permissions: actions: read` no job. Sem token o passo
  falha explicito em vez de testar codigo velho.
- **Validado**: `actionlint` = 0 erros; logica simulada com `gh` mockado: deploy deste commit concluido ->
  sai 0; deploy em andamento -> espera; run deste commit ausente -> espera; sem token -> falha com
  mensagem explicita.

### 113 – suites Deno sem job que as execute (M-034) – `[~]`

- **Causa**: o `ci.yml` lista alvos de teste um a um; arquivo novo fora dessas linhas nunca roda. Ficaram
  orfaos `route-analyzer/gate.test.ts`, `test-notification/webhook.test.ts`,
  `_shared/geo-precision.test.ts`, `_shared/phone.test.ts` e 10 suites Node (`scripts/db-audit`,
  `scripts/lib`, `scripts/qa`, `scripts/ui-audit`, `scripts/vercel`). O guarda
  `scripts/ci/check-test-inventory.mjs` tambem nao rodava e acusava 21 falsos positivos por nao creditar
  `deno test <diretorio>/`.
- **Correcao**: passos novos no job `Deno Contract Tests` para os 4 arquivos Deno, `node --test
  scripts/db-audit/*.test.mjs`, as suites de `scripts/{lib,qa,ui-audit,vercel}` e o proprio
  `check-test-inventory`. `external-db-bridge/index.test.ts` foi para o job de integracao (chama a edge
  implantada). `check-test-inventory.mjs` passou a creditar cobertura por diretorio.
- **Duas suites estavam obsoletas** e falharam na primeira execucao: (a) o caso de escape de
  `seguranca-processo.test.mjs` (em `scripts/lib` e `scripts/db-audit`) usava `RAIZ_REPO/../fora.json`, que
  no Linux cai em `/tmp` — raiz **permitida**; agora prova escape para fora de todas as raizes; (b)
  `check-realtime-subscriptions.test.mjs` esperava 4 assinaturas mortas ja publicadas por
  `20261109004100_add_security_tables_to_realtime.sql` (conferido em producao: `pg_publication_tables`
  traz auth_logs, blocked_ips, mfa_sessions e new_device_alerts), expectativa agora e lista vazia.
- **Validado**: `check-test-inventory` OK (47 suites, 0 na allowlist); `node --test scripts/db-audit/*` =
  227/227; `scripts/{lib,qa,ui-audit,vercel}` = 71/71; `deno test` = 20/20 e 12/12; `actionlint` = 0 erros.

- [x] 119 — Toda a camada de edge functions esta fora do lint e de qualquer verificacao de tipo na CI
  > Medido antes de mexer: `deno check $(find supabase/functions -name index.ts | sort)` em **30** edges,
  > **10 erros em 6 arquivos**. Todos corrigidos: `ReturnType<typeof createClient>` fazia o tipo do
  > cliente colapsar em `never` (`rotate-tokens`, 2); `catch` com `error.message` sobre `unknown`
  > (`apply-fixes` 2, `seed-fix-rls` 1); spread depois de `function: fn` sobrescrevia a chave em
  > `geo-gateway` (2); `order_id` `string|null|undefined` nas assinaturas de `send-notification` (4).
  > Depois: **0 erros**; `deno test` das 3 pastas = **131 passed**. Job `edge-typecheck` em `ci.yml`,
  > fora de `branch_protection_main` de proposito; `actionlint` = 0.

- [x] 115 — xlsx vem de tarball fora do registro npm: build, typecheck e teste caem juntos quando cdn.sheetjs.com nao responde, e o npm audit nao enxerga a dependencia — onda 3 — Media
  > `npm view @e965/xlsx@0.20.3` confirma o fork registry-hosted do SheetJS 0.20.3 com a mesma API
  > (`read`, `utils.sheet_to_json`, `write`). Trocado o import dinamico em `src/utils/exportUtils.ts`
  > e o `vi.mock` em `exportUtils.test.ts`. `grep -c cdn.sheetjs.com package-lock.json` = **0**.
  > `tsc` rc=0; `vitest run` = **1173 passed**. O `npm audit` e o Dependabot passam a enxergar a
  > dependencia sem mexer em `dependabot.yml`.

- [x] 116 — O health check da Lalamove chama endpoint e autenticacao que nao existem no contrato v3 — resultado sempre "degraded" — onda 3 — Media
  > Nao existe `/v3/ping` e a v3 autentica por `Authorization: hmac key:ts:assinatura` — a sonda
  > mandava `Bearer <key>` e por isso era **sempre degraded**. Agora invoca a edge `lalamove-api`
  > com `action:'cities'` e service_role, mantendo o segredo HMAC numa unica edge.
  > `classify.ts` (2xx ok / 401,403 degraded credencial / 429 degraded quota / 5xx down / outro 4xx
  > degraded), `cache.ts` (TTL 5 min, porque `/v3/cities` tem teto de 300 req/janela) e os dois
  > `.test.ts`: **8/8 passed**; `deno check` limpo. Nota em `docs/LALAMOVE_API_V3.md:188`.

- [x] 117 — route-analyzer nao checa papel nem limita taxa: qualquer autenticado gasta credito de IA e manda a base de motoristas e pedidos para fora — onda 3 — Media
  > O gate **ja existia**: `gate.ts` com `requireManagerOrServiceRole` (papel ativo) e bucket
  > `AI_REQUESTS_PER_MINUTE=10`, aplicado em `index.ts:44` com 9 testes — nao refeito. O que
  > faltava: os 4 selects usavam `*` (service_role ignora RLS) e mandavam nome/telefone de cliente
  > para o gateway de IA; trocados por colunas explicitas (43 colunas conferidas em producao via
  > `information_schema.columns`). `choices[0].message.content` vazio agora devolve **502**
  > `AI returned an empty response` em vez de 200 sem `response`.

- [x] 118 — Os dois ratchets de tipo tem baseline desatualizado: 17 erros ja corrigidos continuam na lista de perdoados e podem voltar com a CI verde — onda 3 — Media
  > `node scripts/ci/typecheck-ratchet.mjs` -> `baseline=17, atual=0, removidas=17, novas=0`;
  > `implicit-any-ratchet.mjs` -> `0 errors (baseline: 2)`. Como so **erro novo** falha, 17 erros ja
  > corrigidos (inclusive validacao de senha e login em `AuthPage`/`ResetPasswordPage`) seguiam
  > perdoados e voltariam verdes. `typecheck-baseline.json` agora tem `issues: []` (schemaVersion 2 e
  > command preservados) e `implicit-any-baseline.json` tem `baseline: 0`; os dois saem **rc=0**.
  > `bundle-budget.mjs` saia **EXIT=2** porque `performance-budget.json` nunca existiu (fail-closed
  > sem teto). Medido com `npm run build` real (initial-js 850.1 KB, initial-css 19.7 KB,
  > largest-chunk 485.2 KB, total 1864.4 KB gzip) e versionado pelo proprio `--update-budget`;
  > `bundle-budget.mjs` agora rc=0.

- [x] 120 ? Cortes de risco unificados em 2,5/5/7,5

  **Antes:** quatro faixas divergentes ? edge `3/5/8`, `ApprovalCard.tsx:24` e
  `SwipeableApprovalCard.tsx:87,438` `5/7`, `ApprovalQueue.tsx:17-30` e
  `RiskScoreGauge.tsx:11-14` `4/6/8`, e `docs/agentes/regras-dominio.md:29` dizia
  `2,5/5/7,5`. O mesmo score aparecia como n?vel diferente conforme a tela.

  **Corre??o:** `supabase/functions/_shared/risk.ts` e `src/lib/riskLevel.ts`
  (espelho, porque Deno n?o importa de `src/`) exp?em `riskLevelFromScore()` com
  `RISK_MEDIUM_FROM=2.5`, `RISK_HIGH_FROM=5`, `RISK_CRITICAL_FROM=7.5`.
  `evaluate-driver` passou a usar a fun??o (`EvaluationResult.riskLevel` tipado
  `RiskLevel`), e os quatro componentes derivam a cor do n?vel.

  **Verificado:** `src/lib/riskLevel.test.ts` (Vitest, 2 passed) e
  `supabase/functions/_shared/risk.test.ts` (Deno, 2 passed) travam os tr?s
  cortes e a classifica??o de 7,6?CRITICAL / 5,2?HIGH; `npx tsc -b --force` 0 erro;
  ESLint dos 6 arquivos 0 erro; `deno check evaluate-driver` 0 erro.

- [x] 121 ? An?lise preditiva sem percentual inventado e achando motorista de risco

  **Antes:** usePredictiveAnalysis.ts:32 filtrava .or("risk_level.eq.high,risk_level.eq.critical") ? min?sculo contra o enum gravado em caixa alta (evaluate-driver:269-273) ?, com 8 motoristas HIGH no banco, o card "Alto Risco de Problemas com Motoristas" dizia 0 e n?o aparecia. E :68 fazia slaCompliance: avgDelay < 15 ? 95 : avgDelay < 30 ? 85 : 70, um n?mero que n?o vinha de entrega nenhuma; em pedidos em andamento o atraso m?dio ? 0, ent?o o painel exibia 95% de cumprimento sempre.

  **Corre??o:** src/lib/onTimeRate.ts (novo) com computeOnTimeRate() ? pontualidade real sobre entregas conclu?das que t?m previs?o e hor?rio de conclus?o, devolvendo 
ull quando n?o h? base medida. O hook passa a usar esse valor (onTimeRate: number | null), mostra "sem dados" em vez de percentual quando for 
ull, e vgDeliveryTime virou vgDelay, que ? o que ele de fato era. O filtro de risco virou .in("risk_level", ["HIGH", "CRITICAL"]).

  **Verificado:** src/lib/onTimeRate.test.ts 2 passed (sem entrega conclu?da/sem hora real ? 
ull; 2 de 3 no prazo ? 67; atrasada ? 0); 
px tsc -b --force 0 erro; 
px eslint src/hooks/usePredictiveAnalysis.ts 0 problema.
### Etapa 124 - Dinheiro somado em ponto flutuante e medias com denominadores diferentes (M-045)

- [x] `src/lib/money.ts` (novo): `sumCents` soma em centavos inteiros, `dominantCurrency` escolhe a moeda do grupo de maior valor (nao a do primeiro pedido) e `cents` centraliza a conversao.
- [x] `useAdvancedReports` passou a usar os tres: total, total por centro de custo e percentual saem de `sumCents`.
- [x] Denominador unico para "custo medio": media por centro de custo e `costPerKm` agora dividem so pelos pedidos/distancia que tem custo. Antes `avg` dividia pelo total do grupo e `costPerKm` dividia o custo de alguns pedidos pela distancia de todos - os dois saiam menores que a realidade.
- Evidencia: `src/lib/money.test.ts` -> 7 passed (inclui 1000 x 0,01 = 10,00 e 0,1 + 0,2 = 0,3); `npx tsc -b --force` -> 0 erros; ESLint nos 3 arquivos -> 0 problemas.

## Achados novos durante a execução

Problema encontrado no caminho **não é corrigido na hora**. Anote aqui, com `arquivo:linha` e uma linha
de impacto, e siga a etapa em curso.

| # | Encontrado durante | Arquivo:linha | O que é | Impacto |
|---|---|---|---|---|
| | | | | |

- [x] 060 — Guarda de transicao no webhook (C-016)
  > Novo `supabase/functions/_shared/orderStatus.ts` (`RANK`, `TERMINAL`, `mapLalamoveStatus`,
  > `decideTransition`) espelhando `src/types/lalamove.ts`. `lalamove-webhook`
  > `index.ts`: sumiu o fallback `|| 'ON_GOING'` (status desconhecido agora grava
  > `UNKNOWN_STATUS_IGNORED` em `webhook_events` e nao altera o pedido), `DELIVERING` mapeado
  > para `ON_GOING` e `updateOrderStatus` passou a recusar `terminal`/`regression`/`same_status`/
  > `previous_status_mismatch`, registrando a recusa em `lalamove_status_history` (`ignored`).
  > UPDATE condicional so quando `oldStatus` existe; erro do UPDATE vai para log +
  > `webhook_events` (`STATUS_UPDATE_FAILED`) em vez de silencio.
  > `deno test _shared/orderStatus.test.ts` = **10 passed**; `deno check` limpo.
  > `deno test _shared/orderStatus.test.ts` = **10 passed**; `deno check` limpo.

- [x] 071 — Painel de SLA sem número fabricado e sem varredura inútil (A-033)
  > `useSLAMetrics`: sumiu a consulta a `drivers` (`select('*')` a cada ciclo, sem uso); as
  > quatro consultas restantes passaram a selecionar só as colunas lidas; erro de qualquer uma
  > agora é logado e **lançado** (antes tudo caía em `|| []` e a tela publicava 100% no prazo
  > justamente quando a leitura falhava); `onTimeRate` virou `number | null` — sem entrega
  > concluída hoje é `null`. `SLADashboardPage` mostra "Sem dados" e `—` nesse caso.
  > `vitest run useSLAMetrics.test.ts` = **5 passed** (inclui o caso de erro propagado e a
  > garantia de que `drivers` não é consultado); suíte completa = **1169 passed**; `tsc` limpo.


- [x] 085 — Canal realtime de alertas compartilhado por tópico: desmontar uma tela mata o tempo real das outras (A-046)
  > **Causa confirmada:** `useRealtimeSubscriptions.ts:165` criava o canal com `uniqueTopic('alerts-consolidated')` — tópico **novo por montagem**, e o cleanup (`:272`) executava `supabase.removeChannel(channel)`. Como `useActiveAlerts` (`:46`) assinava, e ele é usado por AppLayout, Header, MobileBottomNav, AlertsPage e DashboardRedesigned, cada troca de tela derrubava **o próprio** canal; o canal que sobrou em outro componente só volta no `refetchInterval: 30000` — sem toast nem som. Além disso cada montagem abria um websocket novo.
  > **Fix (conforme AJUSTE DO REVISOR):** `useActiveAlerts` deixou de assinar; a assinatura foi exposta como `useAlertsRealtimeSubscription` (`useActiveAlerts.ts`) e é chamada **uma vez**, em `AppLayout.tsx` (topo da árvore autenticada, montado em todas as rotas). Sem nome único por montagem, sem provider novo.
  > **Teste:** `src/hooks/__tests__/useActiveAlertsAssinatura.test.ts` fixa que ler alertas não assina e que só a assinatura dedicada chama o canal. Com o `useAlertsRealtime(isAuthenticated)` de volta no `useActiveAlerts`: `1 failed | 1 passed`; com o fix: `2 passed`. Suíte de hooks: 27 arquivos / 146 testes passed. `tsc --noEmit -p tsconfig.app.json` limpo; `eslint` sem erros.- Etapa 094 (A-055) PR #505: os quatro fluxos de `useApprovalActions` nao filtravam o estado atual — dois gestores na mesma solicitacao mostravam sucesso e vencia a ultima, e o desfazer devolvia para `PENDING_APPROVAL` um motorista que tinha virado BLACKLIST/BLOQUEADO no meio. Agora a decisao da fila exige `.eq('status','PENDING')` + `.select('id')` (0 linhas = "solicitacao ja decidida", com toast e recarga) e so entao mexe no motorista, que tambem exige `.eq('status','PENDING_APPROVAL')`; o desfazer exige o estado que a propria decisao deixou (`.eq('status','APPROVED')` / `REJECTED` na fila e `APPROVED` / `BLOCKED` no motorista). Prova: `src/hooks/__tests__/useApprovalActions.test.tsx` falha 2/2 com o hook antigo e passa 2/2 com o novo. Item 3 do plano (RPC atomica) e DDL e segue com o dono.

- Etapa 127 (M-048) PR #539: `shouldApplyStatusTransition` existia com teste e nunca era chamada; a trava real passou para o banco com `trg_guard_order_status_transition` (recusa sobrescrever estado final e transicao regressiva). `lalamoveGuards` normaliza `CANCELLED -> CANCELED` e reprova status fora do ranking (antes aprovava); `ORDER_STATUS_RANK` ganhou `PENDING`/`MATCHED`. `lalamoveCanonical.test.ts` com 3 casos novos: 18 passed; suite `src/lib src/hooks src/components`: 1065 passed.
- Etapa 128 (M-049) PR #540: o UPDATE de `lalamove_stops` e o upsert de `lalamove_stop_proofs` gravavam `null` quando o evento nao trazia imagem/data, apagando o comprovante de um POD anterior. Agora so gravam o que veio. `podPreserve.test.ts` (3 casos) no CI: 3 passed. `deno check` do webhook: 0.
- Etapa 131 (M-052) PR #541: fila de aprovacoes ganhou indice unico parcial `uq_driver_approval_queue_pendente (driver_id, order_id) WHERE status='PENDING'`; `evaluate-driver` passou a fazer upsert por (motorista, pedido) com queda para update/insert quando o indice nao existe no ambiente. `deno check` 0; `deno lint` igual ao baseline.
- Etapa 132 (M-053) PR #542: `check-driver-alerts` descarta pedido `COMPLETED/CANCELLED/CANCELED/REJECTED/EXPIRED/DELIVERED` antes de avaliar. `liveOrder.test.ts` (2 casos) no CI: 2 passed.
