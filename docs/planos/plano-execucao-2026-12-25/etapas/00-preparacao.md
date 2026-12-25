# Preparação: confirmar o ponto de partida antes de mexer em qualquer coisa

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E001 — Reconferir a `main`, as PRs abertas e o ledger de migrations

- **Rastreio:** 300, 790, 870 (`itens.csv` de 14/12)
- **Onda / ordem:** Preparação · primeira etapa · sequencial
- **Objetivo de negócio:** ninguém refaz o que já entrou nem trabalha por cima de outro agente.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** o plano foi escrito sobre `1e50a9ca` (25/12, 07:33 UTC). Vários agentes trabalham neste repositório ao mesmo tempo e há PRs prontas que resolvem parte dos itens 790 e 870.
- **Escopo — fazer:**
  1. Comparar o HEAD da `main` com `1e50a9ca` e listar os arquivos alterados desde então.
  2. Listar as PRs abertas e marcar no CSV deste plano as etapas que tocam os mesmos arquivos. Em 25/12 havia 24, entre elas #1745 e #1690 (navegação), #1740 (gatilhos de `updated_at`), #1741 (chave nova do Supabase), #1744 e #1630 (manifesto de migrations).
  3. Comparar `supabase/migrations/` com `supabase/migrations-ledger.txt` nos dois sentidos.
- **Escopo — NÃO fazer:** não atualizar branch de outro agente; não aplicar migration.
- **Arquivos/objetos esperados:** `scripts/ci/github-settings-baseline.json`; `supabase/migrations/`; `src/hooks/useMessaging.ts`; `src/hooks/useGeoAdmin.ts`; `src/hooks/useAlertConfigurations.ts`; `src/hooks/useAlertSettings.ts`; `scripts/db-audit/check-grants-fresh.mjs`; `scripts/db-audit/check-manifest-fresh.mjs`; `scripts/db-audit/check-remocoes-destrutivas.mjs`
- **Checklist de conclusão:**
  - [ ] `git log 1e50a9ca..origin/main --oneline` anexado
  - [ ] PRs abertas com arquivos em comum anotadas no CSV
  - [ ] Diferença entre arquivos e ledger registrada (em 25/12: 0 arquivos fora do ledger; 1 versão do ledger sem arquivo)
  - [ ] Resultado registrado no plano + decisão de fluxo: seguir para E002 / fechar item / reabrir a etapa de origem
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E002 — Recuperar a leitura do banco de produção e responder às perguntas em aberto

- **Rastreio:** 205, 340, 5 (`itens.csv` de 14/12) · OBS-N-04 (docs/ANALISE_EXAUSTIVA_E_PLANO_INTEGRACAO_2026-11-21.md:492)
- **Onda / ordem:** Preparação · depois de E001 · sequencial
- **Objetivo de negócio:** as etapas de banco partem do estado real, não do histórico de arquivos.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** nenhum desses quatro pontos pôde ser lido em 25/12: o conector do banco recusou o acesso. O código do item 205 já lê a cota desde 04/12; falta a prova.
- **Escopo — fazer:**
  1. Renovar o token do conector do Supabase do projeto `iecgydonctmabiijadsf` (em 25/12 ele respondeu 401) e rodar só SELECT.
  2. Item 205: ler as últimas 5 linhas de `lalamove_rate_limits` com status 200.
  3. Item 340: contar `user_roles` ativos por papel.
  4. OBS-N-04: listar os avisos `multiple_permissive_policies` do advisor de performance.
  5. Item 5: contar alertas com `escalated_at` preenchido nos últimos 30 dias.
- **Escopo — NÃO fazer:** nenhum INSERT, UPDATE, DELETE ou DDL; não colar nome de pessoa, telefone nem definição de regra de acesso neste repositório público.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/lalamove-rate-limits.ts`; `src/pages/LalamoveQuotaPage.tsx`; `.github/workflows/e2e-autenticado.yml`; `scripts/ci/check-e2e-credenciais.mjs`; `docs/pendencias/P-05-e2e-autenticado-ci.md`; `supabase/migrations/`; `supabase/tests/04_rls_negativa.sql`; `supabase/tests/05_policies_rls.sql`; `docs/pendencias/P-15-pipeline-escalonamento-alertas.md`
- **Checklist de conclusão:**
  - [ ] `SELECT 1` pelo conector responde sem 401
  - [ ] `SELECT count(*) FROM lalamove_rate_limits WHERE status=200 AND limit_total IS NOT NULL AND created_at > now()-interval '7 days'` → número registrado (maior que 0 fecha o item 205)
  - [ ] `SELECT role,count(*) FROM user_roles WHERE is_active GROUP BY 1` → contagem registrada
  - [ ] Quantidade de avisos do advisor registrada (0 fecha OBS-N-04)
  - [ ] Resultado registrado no plano + decisão de fluxo: seguir para E003 / fechar item / reabrir a etapa de origem
  - [ ] Inventário atualizado: 205 → resolvido (E002)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E003 — Conferir quais segredos existem nas edge functions, só pelos nomes

- **Rastreio:** 268, 281, 275, 288 (`itens.csv` de 14/12)
- **Onda / ordem:** Preparação · depois de E002 · sequencial
- **Objetivo de negócio:** saber o que depende de credencial antes de agendar as etapas que precisam dela.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** os documentos do repositório registram ausentes, em 19/12, os três secrets do Mapbox; nenhum canal de alerta tinha credencial em 17/12.
- **Escopo — fazer:**
  1. Listar os nomes dos secrets do projeto Supabase pela API de gestão.
  2. Marcar presente ou ausente: chaves da Lalamove, `MAPBOX_SERVER_TOKEN`, `MAPBOX_USERNAME`, `MAPBOX_TOKENS_API_TOKEN`, `GOOGLE_MAPS_SERVER_KEY`, `ZAPP_API_URL`, `ZAPP_API_KEY`, `ZAPP_EXTERNAL_SEND_URL`, `ZAPP_EXTERNAL_SEND_SECRET`, `ZAPP_CALLBACK_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_FROM_SEGURANCA`, `SMS_PROVIDER_API_KEY`, `SMS_SENDER`, `SMS_WEBHOOK_SECRET`.
- **Escopo — NÃO fazer:** nunca imprimir valor de segredo; não criar secret nesta etapa.
- **Arquivos/objetos esperados:** `docs/planos/plano-execucao-2026-12-25/plano_200_etapas.csv`
- **Checklist de conclusão:**
  - [ ] Tabela nome × presente/ausente registrada, sem valores
  - [ ] Etapas que dependem de secret ausente marcadas como `⛔ bloqueada` no CSV
  - [ ] Resultado registrado no plano + decisão de fluxo: seguir para E004 / fechar item / reabrir a etapa de origem
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E004 — Ler o estado do n8n, da Vercel e do cabeçalho de segurança em produção

- **Rastreio:** 315, 839, 85, 198 (`itens.csv` de 14/12) · OBS-N-06 (docs/ANALISE_EXAUSTIVA_E_PLANO_INTEGRACAO_2026-11-21.md:544)
- **Onda / ordem:** Preparação · depois de E001 · sequencial
- **Objetivo de negócio:** saber o que está ligado fora do repositório.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** o repositório só mostra os JSON do n8n e o baseline das variáveis; o que roda de fato nunca foi conferido. `vercel.json` já traz a política em modo de bloqueio.
- **Escopo — fazer:**
  1. No n8n, listar workflows ativos que citam `bitrix`, `lalamove` ou `LLM-F0` e contar as execuções dos últimos 30 dias (itens 315 e 839).
  2. Na Vercel, comparar o destino das variáveis de Supabase em Preview e em Production, sem copiar valores (OBS-N-06), e registrar o que o plano atual oferece de firewall (item 198).
  3. Ler `content-security-policy` da URL de produção e abrir mapa, login e relatórios com o console aberto (item 85).
- **Escopo — NÃO fazer:** não desativar nada; não mudar variável.
- **Arquivos/objetos esperados:** `n8n/README.md`; `docs/agentes/deploy.md`; `SECURITY_CHECKLIST.md`; `vercel.json`
- **Checklist de conclusão:**
  - [ ] Lista de workflows ativos com total de execuções em 30 dias registrada
  - [ ] Registro "Preview usa o mesmo banco: sim/não"
  - [ ] `curl -sI https://lalamove-v2.vercel.app | grep -i content-security-policy` → cabeçalho presente
  - [ ] 0 bloqueios de CSP no console nas três telas (0 fecha o item 85)
  - [ ] Resultado registrado no plano + decisão de fluxo: seguir para E005 / fechar item / reabrir a etapa de origem
  - [ ] Inventário atualizado: 85 → resolvido (E004)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E005 — Abrir em produção as seis telas ligadas em 17/12 e registrar o resultado

- **Rastreio:** OBS-E-14 (docs/auditorias/orfaos-2026-12-17/FECHAMENTO.md, "NÃO VERIFICADO")
- **Onda / ordem:** Preparação · depois de E001 · sequencial
- **Objetivo de negócio:** descobrir tela quebrada antes de o usuário descobrir.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **OBS-E-14:** As 6 telas ligadas em 17/12 (excluir erro, detalhe externo, perfil e edição de motorista, conquistas, histórico de cache) nunca foram abertas em produção depois do deploy. [docs/auditorias/orfaos-2026-12-17/FECHAMENTO.md, "NÃO VERIFICADO"…]
- **Escopo — fazer:**
  1. Com conta de administrador, abrir: excluir erro, detalhe de cadastro externo, perfil do motorista, edição de motorista, conquistas e histórico de cache.
  2. Exercitar cada função com registro de teste e anotar o resultado.
- **Escopo — NÃO fazer:** não editar nem excluir registro real.
- **Arquivos/objetos esperados:** `docs/auditorias/orfaos-2026-12-17/FECHAMENTO.md`
- **Checklist de conclusão:**
  - [ ] As 6 telas abrem sem erro no console (captura de cada uma)
  - [ ] Tela com erro anotada em "Achados fora de escopo" com arquivo e mensagem
  - [ ] Resultado registrado no plano + decisão de fluxo: seguir para E006 / fechar item / reabrir a etapa de origem
  - [ ] Inventário atualizado: OBS-E-14 → resolvido (E005)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).
