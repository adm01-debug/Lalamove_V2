# Onda 10: sai do banco e do repositório o que ninguém usa, com cópia e aprovação

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E177 — Tirar o Bitrix24 dos últimos pontos do código e da esteira

- **Rastreio:** 326, 877 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 10 · depois de E115 · paralelizável com E180, E181, E182, E183
- **Objetivo de negócio:** ninguém procura uma integração que acabou.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **326:** A integração inteira saiu (tela, edges, crons e tabelas). Sobram três pontos vivos no código: o filtro 'Bitrix24 (desativado)' no histórico de notificações, a leitura da chave antiga bitrix24_configured no navegador e o apelido 'bitrix24' na sonda… [src/pages/NotificationHistoryPage.tsx:21 e :104; src/pages/notificationHistory/labels.ts:24-45…]
  - **877:** A CI e o deploy não têm mais testes nem edges do Bitrix24, e o deploy passou a apagar function órfã. Restam menções mortas: comentário no config.toml, nomes BITRIX24_* no baseline da Vercel, mapeamento no gerador de contexto e um arquivo inexistente… [grep bitrix em ci.yml e deploy-edges.yml = só comentários (450 e 89-91); supabase/config.toml:21…]
- **Escopo — fazer:**
  1. Remover a opção do filtro de notificações, a leitura da chave antiga no navegador e o apelido na sonda de saúde.
  2. Limpar o comentário do `config.toml`, o mapeamento do gerador de contexto e as linhas mortas dos dois baselines.
- **Escopo — NÃO fazer:** não mexer em migrations históricas.
- **Arquivos/objetos esperados:** `src/pages/NotificationHistoryPage.tsx`; `src/pages/notificationHistory/labels.ts`; `src/lib/external-data-config.ts`; `supabase/functions/check-external-api/index.ts`; `supabase/config.toml`; `scripts/ai-context/gerar.mjs`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `git grep -in bitrix -- src supabase/functions/check-external-api supabase/config.toml` → só tipos e testes
  - [ ] `node --test scripts/ci/*.unit.mjs` → verde
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: o histórico de notificações não lista mais o canal (captura ou log)
  - [ ] Inventário atualizado: 326 → resolvido (E177)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E178 — Revogar o acesso do sistema ao Bitrix24

- **Rastreio:** 197, 877 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 10 · depois de E070, E177 · paralelizável com E180, E181, E182, E183
- **Objetivo de negócio:** uma chave de um sistema desligado deixa de abrir porta.
- **Tipo:** configuração/segredo/painel · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D20 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **197:** O código OAuth, as edges e o cron saíram. Resta revogar as credenciais no próprio Bitrix24 e apagar os segredos BITRIX24_* das edge functions no Supabase, se existirem. [ls supabase/functions sem bitrix24-* nem rotate-tokens; grep BITRIX em supabase/functions e .env.example = 0…]
  - **877:** A CI e o deploy não têm mais testes nem edges do Bitrix24, e o deploy passou a apagar function órfã. Restam menções mortas: comentário no config.toml, nomes BITRIX24_* no baseline da Vercel, mapeamento no gerador de contexto e um arquivo inexistente… [grep bitrix em ci.yml e deploy-edges.yml = só comentários (450 e 89-91); supabase/config.toml:21…]
- **Escopo — fazer:**
  1. Revogar no Bitrix24 o aplicativo e o webhook.
  2. Apagar os secrets de nome `BITRIX24_*` e tirá-los do baseline da Vercel e de `docs/agentes/lalamove-api.md`.
- **Escopo — NÃO fazer:** não apagar o padrão de detecção antes da revogação.
- **Arquivos/objetos esperados:** `docs/agentes/lalamove-api.md`; `scripts/ci/vercel-env-baseline.json`; `scripts/ci/check-repo-secrets.mjs`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `supabase secrets list` filtrado por BITRIX24 → 0
  - [ ] `node scripts/ci/check-repo-secrets.mjs` → verde
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 197, 877 → resolvido (E178)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E179 — Fechar o arquivo do Bitrix24 no banco e descrever as tabelas que ficam

- **Rastreio:** 784, 249 (`itens.csv` de 14/12) · OBS-E-11 (docs/pendencias/P-13-comment-on-table-faltantes.md, "O que fazer" e "Resultado")
- **Onda / ordem:** Onda 10 · depois de E088, E178 · paralelizável com E184, E185, E186, E187
- **Objetivo de negócio:** pedido antigo recebe recusa clara, e quem abre o banco entende cada tabela.
- **Tipo:** banco (dado) + banco (DDL/RLS/rotina) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D20 (seção 3) — bloqueia só os passos marcados com "espera"; o resto pode ser feito já
- **Contexto mínimo (da auditoria):**
  - **784:** Tabelas, colunas, gatilhos e crons do Bitrix24 saíram da produção. Sobram: duas tabelas de arquivo, a RPC enfileirar_job que voltou a aceitar os tipos bitrix (o banco recusa depois, com erro cru), 'bitrix24' em dois CHECKs de canal, e três… [supabase/migrations/20261221150000_descomissiona_bitrix24.sql:207-216 no ledger (296)…]
  - **249:** geo_price_list e as demais tabelas do sistema têm comentário. Faltam só as 7 tabelas do barramento de eventos (kit vendorizado) e a tabela de arquivo bitrix24_legado_tokens. [supabase/migrations/20261219104200_indices_duplicados_e_comentario_geo_price_list.sql:32 (ledger linha 279)…]
  - **OBS-E-11:** As 7 tabelas da troca de eventos entre sistemas nasceram depois da campanha de comentários e não têm descrição no banco. [Nas migrations não há COMMENT ON TABLE para evento_destinos, outbox, outbox_entregas, evento_inbox…]
- **Escopo — fazer:**
  1. Recriar `enfileirar_job` sem os dois tipos (espera D20).
  2. Refazer as duas regras de canal depois de conferir 0 linhas (espera D20).
  3. Com D20 = apagar: copiar e derrubar as duas tabelas de arquivo; regerar os tipos (espera D20).
  4. Migration só com `COMMENT ON TABLE`, protegida por `to_regclass`.
- **Escopo — NÃO fazer:** não apagar sem a cópia; não editar os arquivos do kit.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo); `src/integrations/supabase/types/sistema.tables.ts`; `supabase/promo-tarefas/promo_eventos_modelo.sql`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (consulta; cópia em local privado se houver dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `SELECT enfileirar_job('bitrix_sync','{}')` → `tipo_invalido`
  - [ ] `SELECT count(*) FROM pg_tables WHERE tablename LIKE 'bitrix24%'` → 0
  - [ ] Consulta de tabelas sem comentário em `public` → 0 linhas
  - [ ] Versão aplicada aparece em `supabase/migrations-ledger.txt`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 784, 249, OBS-E-11 → resolvido (E179)
- **Evidência a anexar no fechamento:** link da PR, aprovação, local da cópia e consultas de antes e depois · link da PR, aprovação, consultas de antes e depois e versão aplicada.
- **Rollback:** restaurar a partir da cópia registrada e reverter a PR. aplicar o SQL de volta da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E180 — Preparar a retirada de três tabelas e oito funções sem uso

- **Rastreio:** 783, 788, 705 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 10 · depois de E002, E088 · paralelizável com E177, E178, E184, E185
- **Objetivo de negócio:** só sai o que está provado sem uso.
- **Tipo:** banco (preparação, sem aplicar) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D38 (seção 3) — bloqueia só os passos marcados com "espera"; o resto pode ser feito já
- **Contexto mínimo (da auditoria):**
  - **783:** Três tabelas sem uso seguem em produção, vazias: email_verifications, password_reset_tokens e security_test_logs. system_logs não existe em produção (só nasce num banco recriado do zero). [inventario/estado/banco.json (22/12): 0 linhas nas três e email_verifications em tabelas_orfas…]
  - **788:** Várias das ~20 funções citadas não existem em produção (só num banco recriado). Das que existem, seguem sem chamador: cancel_job, check_login_lockout, get_user_roles, is_aal2, is_token_valid, use_reset_token, run_rls_security_audit e… [src/integrations/supabase/types/functions.tables.ts (gerado da produção) não traz get_queue_statistics…]
  - **705:** mcp_exec e mcp_exec_many continuam no banco, agora versionadas e executáveis só pela chave de serviço. São ferramenta do conector de diagnóstico, não do sistema; não há registro de quem ainda as usa. [supabase/migrations/20270104000200_recupera_rpcs_aplicadas_sem_migration.sql:131-175 recria as duas com…]
- **Escopo — fazer:**
  1. Conferir em `pg_proc` e `pg_depend` que nada chama as oito funções.
  2. Perguntar ao dono se alguma ferramenta usa as duas funções de diagnóstico (D38).
  3. Escrever a migration, recriando antes a limpeza diária sem a chamada antiga, e o caminho de volta (espera D38).
- **Escopo — NÃO fazer:** não aplicar em produção.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo); `src/integrations/supabase/types/functions.tables.ts`; `src/integrations/supabase/types/acesso.tables.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Consulta de dependências anexada com 0 chamador
  - [ ] `bash supabase/tests/run.sh` e `npx tsc -b` → verdes
  - [ ] PR mergeada na `main` com checks verdes
- **Evidência a anexar no fechamento:** link da PR, aprovação e saída do teste em banco descartável.
- **Rollback:** fechar a PR; nada foi aplicado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E181 — Retirar do banco as tabelas e funções sem uso

- **Rastreio:** 783, 788, 705 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 10 · depois de E180 · paralelizável com E177, E178, E184, E185
- **Objetivo de negócio:** o banco fica menor e mais fácil de entender.
- **Tipo:** banco (dado) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D38 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **783:** Três tabelas sem uso seguem em produção, vazias: email_verifications, password_reset_tokens e security_test_logs. system_logs não existe em produção (só nasce num banco recriado do zero). [inventario/estado/banco.json (22/12): 0 linhas nas três e email_verifications em tabelas_orfas…]
  - **788:** Várias das ~20 funções citadas não existem em produção (só num banco recriado). Das que existem, seguem sem chamador: cancel_job, check_login_lockout, get_user_roles, is_aal2, is_token_valid, use_reset_token, run_rls_security_audit e… [src/integrations/supabase/types/functions.tables.ts (gerado da produção) não traz get_queue_statistics…]
  - **705:** mcp_exec e mcp_exec_many continuam no banco, agora versionadas e executáveis só pela chave de serviço. São ferramenta do conector de diagnóstico, não do sistema; não há registro de quem ainda as usa. [supabase/migrations/20270104000200_recupera_rpcs_aplicadas_sem_migration.sql:131-175 recria as duas com…]
- **Escopo — fazer:**
  1. Aplicar a migration aprovada.
  2. Acompanhar a limpeza diária do dia seguinte.
- **Escopo — NÃO fazer:** não apagar tabela com linha.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo); `SECURITY_CHECKLIST.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (consulta; cópia em local privado se houver dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `SELECT to_regclass` das três tabelas → nulo
  - [ ] Funções da lista em `pg_proc` → 0
  - [ ] `daily-cleanup-with-logging` sem falha no dia seguinte
  - [ ] Versão aplicada aparece em `supabase/migrations-ledger.txt`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 783, 788, 705 → resolvido (E181)
- **Evidência a anexar no fechamento:** link da PR, aprovação, local da cópia e consultas de antes e depois.
- **Rollback:** restaurar a partir da cópia registrada e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E182 — Neutralizar dois comandos antigos que só valem em banco recriado

- **Rastreio:** OBS-G-01 (anexo G §1 (20260828000003:22-27 e 20260828000004:89-90); resíduo do item 853)
- **Onda / ordem:** Onda 10 · depois de E088 · paralelizável com E178, E184, E185, E186
- **Objetivo de negócio:** recuperar o banco não muda o papel de ninguém.
- **Tipo:** banco (preparação, sem aplicar) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D38 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):** detalhe reservado (regra 12); partir da linha do item em `itens.csv`.
- **Escopo — fazer:**
  1. Aplicar o que o anexo G, seção 1, descreve, com nota do motivo nos arquivos.
  2. Registrar no guia de restauração a conferência de papéis.
- **Escopo — NÃO fazer:** não rodar nada em produção: as versões já constam no ledger.
- **Arquivos/objetos esperados:** `supabase/migrations/20260828000003_comprehensive_rls_fix.sql`; `supabase/migrations/20260828000004_populate_permissions.sql`; `docs/agentes/banco.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Replay com 2 usuários de teste: papéis iguais antes e depois
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: OBS-G-01 → resolvido (E182)
- **Evidência a anexar no fechamento:** link da PR, aprovação e saída do teste em banco descartável.
- **Rollback:** fechar a PR; nada foi aplicado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E183 — Unificar regras de acesso repetidas, se a medição mostrar que vale

- **Rastreio:** OBS-N-04 (docs/ANALISE_EXAUSTIVA_E_PLANO_INTEGRACAO_2026-11-21.md:492)
- **Onda / ordem:** Onda 10 · depois de E002, E105 · paralelizável com E184, E185, E186, E187
- **Objetivo de negócio:** leitura mais rápida sem mudar quem vê o quê.
- **Tipo:** banco (DDL/RLS/rotina) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** detalhe reservado (regra 12); partir da linha do item em `itens.csv`.
- **Escopo — fazer:**
  1. Se E002 achou avisos: fundir só as duplicatas exatas, uma tabela por migration.
  2. Se não achou: fechar com o resultado do advisor.
- **Escopo — NÃO fazer:** não mudar acesso.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo); `supabase/tests/04_rls_negativa.sql`; `supabase/tests/05_policies_rls.sql`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (consulta; cópia em local privado se houver dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Avisos do advisor nas tabelas tocadas → 0
  - [ ] `bash supabase/tests/run.sh` → verde sem alterar os testes
  - [ ] Versão aplicada aparece em `supabase/migrations-ledger.txt`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: OBS-N-04 → resolvido (E183)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois e versão aplicada.
- **Rollback:** aplicar o SQL de volta da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).
