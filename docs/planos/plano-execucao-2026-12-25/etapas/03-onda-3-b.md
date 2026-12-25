# Onda 3: avisos, alertas e rotinas automáticas funcionam e avisam quando param

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E049 — Pôr prazo nas chamadas entre funções do servidor

- **Rastreio:** OBS-B-03 (B_edges.md, 'Fetch sem timeout (detalhe)', último ponto (functions.invoke sem…)
- **Onda / ordem:** Onda 3 · depois de E041, E045 · paralelizável com E046, E047, E048, E051
- **Objetivo de negócio:** uma função travada não atrasa a fila inteira.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **OBS-B-03:** Os itens 29 e 776 puseram prazo nas chamadas fetch, mas as chamadas functions.invoke entre edges continuam sem limite. Se a edge chamada travar, o trabalhador da fila fica preso até o limite da plataforma e o resto do lote atrasa. [supabase/functions/job-worker/index.ts:104,147,161,224,240; escalate-alerts/index.ts:84…]
- **Escopo — fazer:**
  1. Criar os clients dessas edges com global.fetch = comPrazo(fetch, N), com N maior que o prazo interno da edge chamada e menor que o limite da plataforma.
  2. Tratar o estouro de prazo como falha do job, para ele voltar à fila com tentativa contada.
- **Escopo — NÃO fazer:** não mudar o prazo interno de cada edge.
- **Arquivos/objetos esperados:** `supabase/functions/job-worker/index.ts`; `supabase/functions/escalate-alerts/index.ts`; `supabase/functions/check-driver-alerts/index.ts`; `supabase/functions/send-notification/index.ts`; `supabase/functions/_shared/httpTimeout.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste: edge chamada que não responde vira falha do job com tentativa contada
  - [ ] `deno test --allow-all --no-check supabase/functions/job-worker` → verde
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: OBS-B-03 → resolvido (E049)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E050 — Responder à Lalamove sem esperar o envio ao motorista

- **Rastreio:** OBS-N-02 (docs/ANALISE_EXAUSTIVA_E_PLANO_INTEGRACAO_2026-11-21.md:351 (3.4) e :449 (B36))
- **Onda / ordem:** Onda 3 · depois de E032, E048, E049 · paralelizável com E046, E047, E051, E053
- **Objetivo de negócio:** provedor lento não faz a Lalamove desligar o nosso endereço.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **OBS-N-02:** A avaliação do motorista e as notificações internas já vão para a fila, mas o aviso ao motorista (WhatsApp ou SMS) é enviado dentro do próprio webhook. Com os canais ligados, um provedor lento segura a resposta por até 15 s por tentativa, e a… [supabase/functions/lalamove-webhook/index.ts:568-590 (notifyDriverEvent aguarda notifyDriver) com await em…]
- **Escopo — fazer:**
  1. `notifyDriverEvent` passa a enfileirar com chave evento, pedido e sequência.
  2. `job-worker` ganha o caso que chama `notifyDriver` com o mesmo payload.
  3. Preservar a ordem dos avisos de um mesmo pedido.
- **Escopo — NÃO fazer:** não mudar os textos nem as regras de envio.
- **Arquivos/objetos esperados:** `supabase/functions/lalamove-webhook/index.ts`; `supabase/functions/lalamove-webhook/notificationQueue.ts`; `supabase/functions/job-worker/index.ts`; `supabase/functions/_shared/messaging/notify-driver.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste do webhook com provedor que demora 15 s responde sem aguardar
  - [ ] Mesmo evento repetido gera 1 job
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: OBS-N-02 → resolvido (E050)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E051 — Fazer o alerta de "webhook em silêncio" ignorar recusas e testes

- **Rastreio:** 299 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 3 · sem dependência direta · paralelizável com E048, E049, E050, E053
- **Objetivo de negócio:** o alerta aparece quando importa, não todo dia sem pedido.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **299:** A tela para registrar o endereço do webhook, o autoteste assinado e o alerta de silêncio já existem. Falta um admin clicar em registrar com a conta real. O alerta de silêncio também precisa de ajuste: conta recusas e autotestes como tráfego e… [src/components/webhooks/WebhookConfigPanel.tsx (commit dbb92445, #1533) em src/pages/WebhooksPage.tsx:178…]
- **Escopo — fazer:**
  1. Tirar do cálculo SIGNATURE_MISSING, SIGNATURE_INVALID, REPLAY_REJECTED, DUPLICATE_IGNORED e os autotestes.
  2. Alertar só quando houver pedido ativo.
- **Escopo — NÃO fazer:** não mudar a gravação dos eventos.
- **Arquivos/objetos esperados:** `supabase/functions/lalamove-token-refresh/index.ts`; `supabase/functions/lalamove-token-refresh/integration-watchdog.ts`; `supabase/functions/lalamove-token-refresh/integration-watchdog.test.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `deno test --allow-read supabase/functions/lalamove-token-refresh/integration-watchdog.test.ts` → verde com "só recusas = silêncio" e "sem pedido ativo = sem alerta"
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E052 — Registrar na Lalamove o endereço que recebe os eventos

- **Rastreio:** 299 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 3 · depois de E050, E051 · paralelizável com E053, E054, E055, E056
- **Objetivo de negócio:** o sistema passa a receber coleta, entrega e cancelamento na hora.
- **Tipo:** configuração/segredo/painel · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D08 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **299:** A tela para registrar o endereço do webhook, o autoteste assinado e o alerta de silêncio já existem. Falta um admin clicar em registrar com a conta real. O alerta de silêncio também precisa de ajuste: conta recusas e autotestes como tráfego e… [src/components/webhooks/WebhookConfigPanel.tsx (commit dbb92445, #1533) em src/pages/WebhooksPage.tsx:178…]
- **Escopo — fazer:**
  1. Com conta de administrador, abrir Webhooks, registrar a URL sugerida e rodar o autoteste.
- **Escopo — NÃO fazer:** não registrar outra URL.
- **Arquivos/objetos esperados:** `src/components/webhooks/WebhookConfigPanel.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `SELECT url, registered_at FROM lalamove_webhook_config WHERE is_active` → URL da edge
  - [ ] Autoteste → HTTP 200
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Inventário atualizado: 299 → resolvido (E052)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E053 — Ligar a limpeza automática de avisos da Lalamove e de alertas resolvidos

- **Rastreio:** 64 (`itens.csv` de 14/12) · OBS-N-03 (docs/ANALISE_EXAUSTIVA_E_PLANO_INTEGRACAO_2026-11-21.md:496)
- **Onda / ordem:** Onda 3 · depois de E048 · paralelizável com E050, E051, E052, E055
- **Objetivo de negócio:** as duas tabelas param de crescer sem limite.
- **Tipo:** banco (DDL/RLS/rotina) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D30 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **64:** A função de limpeza existe e foi aplicada, mas o agendamento foi DESLIGADO de propósito em 15/12 por uma tarefa de segurança (limpezas automáticas). Hoje webhook_events volta a crescer sem limite; a gravação antes de autenticar já virou contador… [20261220090000_webhook_events_retencao.sql no ledger (:289), mas…]
  - **OBS-N-03:** Webhooks, telemetria, login e fila ganharam rotina de limpeza; os alertas não. Alertas antigos e repetidos ficam para sempre na tabela que alimenta sino, painel e escalonamento. [Levantamento de "delete from" em supabase/migrations: há limpeza de webhook_events, query_telemetry…]
- **Escopo — fazer:**
  1. Levar a decisão ao dono.
  2. Se aprovar: criar migration idempotente com cron.schedule('webhook-events-retencao','40 4 * * *','SELECT public.limpar_webhook_events_antigos()') e atualizar docs/CRON_JOBS.md.
  3. Se recusar: registrar a retenção manual e a cadência no mesmo documento.
  4. Função em lotes, só para `service_role`, que apaga alerta resolvido mais velho que o prazo de D30, e cron diário.
  5. Descrever em `docs/CRON_JOBS.md` e `docs/LGPD_SISTEMA.md`.
- **Escopo — NÃO fazer:** não mudar os prazos escolhidos em D30; não apagar alerta aberto nem com envio registrado.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo); `docs/CRON_JOBS.md`; `docs/LGPD_SISTEMA.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (consulta; cópia em local privado se houver dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `SELECT jobname,active FROM cron.job WHERE jobname='webhook-events-retencao'` → 1 linha ativa
  - [ ] No dia seguinte, `SELECT count(*) FROM webhook_events WHERE received_at < now()-interval '180 days'` → 0
  - [ ] Teste SQL: resolvido antigo sai; aberto antigo fica
  - [ ] `SELECT jobname FROM cron.job` inclui a rotina
  - [ ] Versão aplicada aparece em `supabase/migrations-ledger.txt`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 64, OBS-N-03 → resolvido (E053)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois e versão aplicada.
- **Rollback:** aplicar o SQL de volta da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E054 — Resolver os cerca de 1.500 alertas antigos de integração

- **Rastreio:** 177 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 3 · depois de E053 · paralelizável com E051, E052, E055, E056
- **Objetivo de negócio:** o painel volta a mostrar só o que precisa de atenção.
- **Tipo:** banco (dado) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D30 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **177:** O cron não precisa mais ser pausado: virou vigia do coletor, não gasta mais o token e fecha sozinho os alertas quando a coleta volta. Falta fechar o passivo antigo (cerca de 1.497 alertas), porque o fechamento automático só roda com o coletor… [supabase/functions/lalamove-token-refresh/index.ts:80-103 e :371-374 (closeResolvedAlerts)…]
- **Escopo — fazer:**
  1. Contar os alertas abertos por título e exportar a contagem.
  2. Marcar como resolvidos, sem apagar, os INTEGRATION_FAILURE com mais de 30 dias, com a marca `auto_resolved` no metadata.
- **Escopo — NÃO fazer:** não apagar linha.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo)
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (consulta; cópia em local privado se houver dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `SELECT count(*) FROM alerts WHERE type='INTEGRATION_FAILURE' AND is_dismissed=false AND created_at < now()-interval '30 days'` → 0
  - [ ] Versão aplicada aparece em `supabase/migrations-ledger.txt`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 177 → resolvido (E054)
- **Evidência a anexar no fechamento:** link da PR, aprovação, local da cópia e consultas de antes e depois.
- **Rollback:** restaurar a partir da cópia registrada e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E055 — Religar a leitura de carteira e o aviso de saldo baixo, ou encerrar essa parte

- **Rastreio:** 274, 185 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 3 · depois de E051 · paralelizável com E052, E053, E054, E056
- **Objetivo de negócio:** o saldo mostrado é o de hoje, e a corrida não é recusada por falta dele sem aviso.
- **Tipo:** configuração/segredo/painel + edge function · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D15 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **274:** Por desenho o worker não renova mais: ele só vigia. Quem renova é o coletor na máquina do dono, e a sessão está sem renovação automática até alguém refazer o login com o código por SMS. [supabase/functions/lalamove-token-refresh/index.ts:23-37 (vigia, não dono da renovação; commit 80bd082c…]
  - **185:** O alerta de saldo baixo a partir da coleta já existe e não depende mais do webhook; as telas de saldo, extrato e comprovante também. Falta a coleta estar viva: sem sessão no coletor, nada disso recebe dado novo. [supabase/functions/lalamove-token-refresh/index.ts:280-320 (checkWalletBalance lê lalamove_uapi_snapshot) e…]
- **Escopo — fazer:**
  1. Com D15 = manter: na máquina do coletor, conferir a tarefa agendada, refazer o login com o código por SMS e rodar um ciclo.
  2. Com D15 = encerrar: desligar a coleta e os alertas dela e registrar a decisão.
  3. Confirmar que o saldo chega ao snapshot.
  4. Ajustar `WALLET_LOW_FEN` e o teste para o limite escolhido pelo dono.
- **Escopo — NÃO fazer:** não copiar token para arquivo ou chat; não mudar o cálculo do saldo.
- **Arquivos/objetos esperados:** `scripts/uapi-collector/README.md`; `docs/RUNBOOK_LALAMOVE.md`; `supabase/functions/lalamove-token-refresh/index.ts`; `supabase/functions/lalamove-token-refresh/integration-watchdog.test.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Mantido: `SELECT now()-max(updated_at) FROM lalamove_uapi_snapshot` → menos de 1 h por 24 h seguidas
  - [ ] Encerrado: 0 alerta novo da coleta em 48 h
  - [ ] `SELECT max(updated_at) FROM lalamove_uapi_snapshot WHERE resource LIKE 'wallet%'` → menos de 2 h
  - [ ] Teste do limite → verde
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 274, 185 → resolvido (E055)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento · link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** voltar ao estado anterior registrado. reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E056 — Medir tempo e erro das chamadas ao portal da Lalamove

- **Rastreio:** 803 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 3 · sem dependência direta · paralelizável com E054, E055, E057, E058
- **Objetivo de negócio:** dá para saber qual consulta do portal está falhando.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **803:** Criar, cancelar e consultar pedido já deixam rastro. As chamadas ao portal da Lalamove (carteira, cupons, frota, importação) continuam sem tempo nem erro por endpoint, embora o comentário do código diga o contrário. [grep recordQueryTelemetry/query_telemetry em supabase/functions/lalamove-uapi = 0…]
- **Escopo — fazer:**
  1. Em uapiRequest, medir início e fim e chamar recordQueryTelemetry com tableName "lalamove_uapi", o método e o status, no sucesso e na falha.
  2. Não gravar parâmetros nem token.
- **Escopo — NÃO fazer:** não gravar parâmetros nem token.
- **Arquivos/objetos esperados:** `supabase/functions/lalamove-uapi/index.ts`; `supabase/functions/_shared/queryTelemetry.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste: chamada com sucesso e com falha gravam 1 linha cada
  - [ ] `SELECT count(*) FROM query_telemetry WHERE table_name='lalamove_uapi'` → maior que 0 após o uso
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 803 → resolvido (E056)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).
