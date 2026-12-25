# Onda 3: avisos, alertas e rotinas automáticas funcionam e avisam quando param

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E041 — Fazer o aviso de mapa sair e dizer quando ninguém foi avisado

- **Rastreio:** 110 (`itens.csv` de 14/12) · OBS-E-02 (docs/auditorias/canais-alerta-diagnostico-2026-12-17.md, "Efeito no negócio")
- **Onda / ordem:** Onda 3 · sem dependência direta · paralelizável com E042, E045, E046, E047
- **Objetivo de negócio:** gasto alto ou queda chega a alguém, e o painel não mostra verde quando o aviso não saiu.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **110:** O aviso de orçamento e de falha do mapa é gravado, mas não sai do painel: o canal padrão é Slack sem segredo e sem canal ligado, e a mensagem aos colaboradores agora é pelo Zapp. Há ainda um defeito de código: o gateway grava o aviso e consome a… [supabase/functions/geo-gateway/index.ts:164-203 (warnBudgetOnce marca geo_budget.warned_month e só insere em…]
  - **OBS-E-02:** Quando nenhum canal está ativo, a função de envio ainda responde sucesso. O problema fica gravado no registro, mas quem chama e o agendador continuam parecendo saudáveis. [supabase/functions/send-notification/index.ts:955-984 (success: true, "No notification channels configured")…]
- **Escopo — fazer:**
  1. Fazer `warnBudgetOnce` e `evaluateProviderErrors` devolverem o id do alerta e enfileirarem o envio com `_shared/despacho-alerta.ts`.
  2. Marcar o mês como avisado só depois de enfileirar.
  3. Devolver um campo explícito de entrega (delivered: false, reason: no_channel) mantendo HTTP 200 para não gerar repetição na fila.
  4. Contar esses casos na resposta do escalate-alerts e avisar no painel de saúde.
- **Escopo — NÃO fazer:** não escolher canal aqui (etapas E042 e E043); não devolver erro HTTP: a fila repetiria o envio.
- **Arquivos/objetos esperados:** `supabase/functions/geo-gateway/index.ts`; `supabase/functions/geo-gateway/error-monitor.ts`; `supabase/functions/geo-gateway/error-monitor.test.ts`; `supabase/functions/send-notification/index.ts`; `supabase/functions/escalate-alerts/index.ts`; `supabase/functions/test-notification/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `deno test --allow-net --allow-env --allow-read supabase/functions/geo-gateway` → verde: o aviso é enfileirado uma vez por mês
  - [ ] Teste: sem canal → HTTP 200 com `delivered:false` e `reason:no_channel`
  - [ ] `escalate-alerts` devolve a contagem de não entregues
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: OBS-E-02 → resolvido (E041)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E042 — Cadastrar o e-mail da empresa e quem recebe os alertas críticos

- **Rastreio:** 275, 263 (`itens.csv` de 14/12) · OBS-P-04 (docs/auditorias/PENDENCIAS_DOCS_X_REALIDADE_2026-12-05.md:928) · OBS-E-03 (docs/auditorias/canais-alerta-diagnostico-2026-12-17.md, "O que foi medido" e…)
- **Onda / ordem:** Onda 3 · depois de E003 · paralelizável com E041, E045, E046, E047
- **Objetivo de negócio:** cada alerta crítico tem um canal e uma pessoa do outro lado.
- **Tipo:** configuração/segredo/painel · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D02, D03 (seção 3) — bloqueia só os passos marcados com "espera"; o resto pode ser feito já
- **Contexto mínimo (da auditoria):**
  - **275:** O código está pronto e aceita a chave por secret da edge ou pelo cofre edge_secrets, e o painel de segurança avisa quando ela falta. Falta confirmar ou cadastrar a chave do Resend em produção; sem ela ninguém recebe o alerta de aparelho novo. [supabase/functions/new-device-alert/index.ts:66-85; supabase/functions/_shared/resend-key.ts…]
  - **OBS-P-04:** O código recusa enviar e-mail sem EMAIL_FROM e EMAIL_FROM_SEGURANCA num domínio oficial. Os itens 263 e 275 pedem só a chave da Resend; com ela sozinha nenhum e-mail sai. [supabase/functions/_shared/emailSender.ts:9-38 (lança erro sem a variável e recusa o domínio de teste)…]
  - **263:** Nenhum canal de alerta tinha credencial nem destinatário na medição de 17/12: 251 alertas críticos em 30 dias e zero entregas. O código está pronto; falta cadastrar um canal. [docs/auditorias/canais-alerta-diagnostico-2026-12-17.md; leitura dos secrets em…]
  - **OBS-E-03:** Nenhum dos 2 administradores tinha telefone no cadastro do Departamento Pessoal em 17/12. Mesmo com canal ligado, o aviso por colaborador não teria para onde ir. [docs/auditorias/canais-alerta-diagnostico-2026-12-17.md, tabela "O que foi medido"…]
- **Escopo — fazer:**
  1. Verificar o domínio de envio no Resend com os registros DNS (espera D02 e D03).
  2. Cadastrar `RESEND_API_KEY`, `EMAIL_FROM` e `EMAIL_FROM_SEGURANCA` nas edge functions (espera D02 e D03).
  3. Documentar só os nomes das três variáveis em `.env.example` e em `docs/agentes/pendencias-dono.md` (espera D02 e D03).
  4. Preencher o celular dos administradores no Departamento Pessoal e esperar a sincronização (espera D02).
  5. Preencher os destinatários em `/alert-configurations` e usar o botão de teste (espera D02).
- **Escopo — NÃO fazer:** não escrever a chave em arquivo, commit ou PR; não escrever nome ou telefone neste repositório.
- **Arquivos/objetos esperados:** `.env.example`; `docs/agentes/pendencias-dono.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Domínio como "verified" no Resend
  - [ ] Teste de canal e-mail em `/alert-configurations` → recebido
  - [ ] Entrar de um navegador novo com conta de teste → e-mail de aparelho novo recebido
  - [ ] Botão de teste → entrega confirmada para cada destinatário
  - [ ] `SELECT count(*) FROM alerts_sent` do dia com entrega confirmada → maior que 0
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 275, OBS-P-04, 263, OBS-E-03 → resolvido (E042)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E043 — Ligar os avisos de falha de integração e de mapa sem virar ruído

- **Rastreio:** 112, 110 (`itens.csv` de 14/12) · OBS-E-01 (docs/auditorias/canais-alerta-diagnostico-2026-12-17.md, "O que precisa ser…)
- **Onda / ordem:** Onda 3 · depois de E041, E042 · paralelizável com E045, E046, E047, E048
- **Objetivo de negócio:** falha de integração deixa de passar em silêncio.
- **Tipo:** configuração/segredo/painel · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D02 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **112:** Assinatura inválida de webhook gera alerta e enfileira a entrega, mas INTEGRATION_FAILURE está desligado e nenhuma configuração tem destinatário, então ninguém é avisado. O escalonamento já foi ligado por migration. [supabase/migrations/20261203230000 e 20270106090000 no ledger…]
  - **OBS-E-01:** O alerta de falha de integração, o que mais dispara, está desligado para envio externo por decisão antiga de evitar ruído, e o diagnóstico de 17/12 pede para ligá-lo. [supabase/migrations/20261126170000_enable_delivery_alert_notifications.sql:29-31 (desligado de propósito)…]
  - **110:** O aviso de orçamento e de falha do mapa é gravado, mas não sai do painel: o canal padrão é Slack sem segredo e sem canal ligado, e a mensagem aos colaboradores agora é pelo Zapp. Há ainda um defeito de código: o gateway grava o aviso e consome a… [supabase/functions/geo-gateway/index.ts:164-203 (warnBudgetOnce marca geo_budget.warned_month e só insere em…]
- **Escopo — fazer:**
  1. Ligar INTEGRATION_FAILURE e GEO_BUDGET_WARNING pela tela de alertas, com intervalo mínimo.
  2. Se a contagem de 7 dias mostrar maioria de assinatura inválida vinda de fora, manter esses casos só no painel.
- **Escopo — NÃO fazer:** não ligar todos os tipos de uma vez.
- **Arquivos/objetos esperados:** nenhum arquivo do repositório; registro só neste plano
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `SELECT is_enabled FROM alert_configurations WHERE alert_type IN ('INTEGRATION_FAILURE','GEO_BUDGET_WARNING')` → true nas duas
  - [ ] Teste dos dois cartões → mensagem recebida
  - [ ] Em 24 h, no máximo 1 mensagem por tipo a cada intervalo
  - [ ] Inventário atualizado: 112, OBS-E-01, 110 → resolvido (E043)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E044 — Provar que o alerta não atendido sobe de nível

- **Rastreio:** 5 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 3 · depois de E043 · paralelizável com E045, E046, E047, E048
- **Objetivo de negócio:** alerta esquecido chega a outra pessoa.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **5:** O código e a migration da janela de 24h estão prontos e aplicados, mas não há prova de que algum alerta tenha sido escalado de fato em produção (escalated_at). Depende de existir canal com destino. [supabase/migrations/20261221090000_escalonamento_janela_24h.sql e…]
- **Escopo — fazer:**
  1. Criar um alerta crítico de teste, não reconhecer e esperar o ciclo de 5 minutos.
  2. Registrar o resultado em P-15.
- **Escopo — NÃO fazer:** não mexer em alerta real.
- **Arquivos/objetos esperados:** `docs/pendencias/P-15-pipeline-escalonamento-alertas.md`
- **Checklist de conclusão:**
  - [ ] `SELECT escalated_at FROM alerts WHERE id=<teste>` → preenchido
  - [ ] Segunda mensagem recebida pelo destino do escalonamento
  - [ ] Resultado registrado no plano + decisão de fluxo: seguir para E045 / fechar item / reabrir a etapa de origem
  - [ ] Inventário atualizado: 5 → resolvido (E044)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E045 — Destravar a previsão de chegada e só gastar mapa quando ela é recalculada

- **Rastreio:** 151, 153 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 3 · sem dependência direta · paralelizável com E042, E043, E044, E048
- **Objetivo de negócio:** a previsão mostrada não congela e o mapa não gasta chamada à toa.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **151:** A cadência de 1 minuto já está em produção, mas o ETA continua congelando quando passa de 15 minutos: a checagem de 'andou mais de 300 m' consulta uma coluna que não existe na tabela de posições, recebe vazio e pula o recálculo (lido no código… [Migration 20261219104100 no ledger (:278). supabase/functions/job-worker/index.ts:985-990 lê driver_locations…]
  - **153:** A meta não foi medida com pedido real e não descreve mais o código: o ETA usa Directions, não Matrix, e a rota é refeita a cada 30 min, contra a meta de 1 por pedido. Há um risco armado: o encaixe na via (Map Matching) roda antes da trava de custo… [supabase/functions/job-worker/index.ts:1107-1109 (snapDriverPosition, exige 2 pontos em tracking_events…]
- **Escopo — fazer:**
  1. Trocar o filtro inexistente `driver_id` por `tracking_id` na leitura de `driver_locations`.
  2. Comparar a posição atual com a do último recálculo.
  3. Fazer o mock do teste falhar com coluna inexistente.
  4. Mover `snapDriverPosition` para depois de `costGuardSkipReason`.
  5. Recalcular em `docs/MAPBOX.md` a meta por pedido com Directions no lugar de Matrix.
- **Escopo — NÃO fazer:** não mudar a cadência; não mudar a trava.
- **Arquivos/objetos esperados:** `supabase/functions/job-worker/index.ts`; `supabase/functions/job-worker/eta-cadence.test.ts`; `docs/MAPBOX.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `deno test --allow-net --allow-env --allow-read supabase/functions/job-worker/eta-cadence.test.ts` → verde: 40 min com motorista andando recalcula
  - [ ] `grep -n "eq('driver_id', driverId)" supabase/functions/job-worker/index.ts` → 0
  - [ ] Teste: recálculo pulado → 0 chamada de snap
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E046 — Guardar a posição recebida do motorista para medir deslocamento

- **Rastreio:** 151 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 3 · depois de E031, E045 · paralelizável com E043, E044, E047, E048
- **Objetivo de negócio:** o recálculo da previsão tem com o que comparar.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **151:** A cadência de 1 minuto já está em produção, mas o ETA continua congelando quando passa de 15 minutos: a checagem de 'andou mais de 300 m' consulta uma coluna que não existe na tabela de posições, recebe vazio e pula o recálculo (lido no código… [Migration 20261219104100 no ledger (:278). supabase/functions/job-worker/index.ts:985-990 lê driver_locations…]
- **Escopo — fazer:**
  1. Fazer `upsertDriverPosition` gravar também um ponto em `driver_locations`.
  2. Corrigir em `docs/CRON_JOBS.md` a descrição da cadência real de posição.
- **Escopo — NÃO fazer:** não aumentar a frequência de sincronização sem medir a cota da Lalamove.
- **Arquivos/objetos esperados:** `supabase/functions/lalamove-api/driverPosition.ts`; `docs/CRON_JOBS.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste: receber posição grava 1 ponto com `tracking_id`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 151 → resolvido (E046)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E047 — Descobrir de onde vieram 657 buscas de endereço em dois dias

- **Rastreio:** 153, 307 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 3 · depois de E002 · paralelizável com E044, E046, E048, E049
- **Objetivo de negócio:** a cota grátis de 2.500 buscas por mês não acaba sem ninguém usar o sistema.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **153:** A meta não foi medida com pedido real e não descreve mais o código: o ETA usa Directions, não Matrix, e a rota é refeita a cada 30 min, contra a meta de 1 por pedido. Há um risco armado: o encaixe na via (Map Matching) roda antes da trava de custo… [supabase/functions/job-worker/index.ts:1107-1109 (snapDriverPosition, exige 2 pontos em tracking_events…]
  - **307:** O aviso de uso do painel Mapbox segue sem registro. Ficou mais relevante: em 18 e 19/12 houve 657 buscas de endereço em dois dias, contra 2.500 grátis por mês. [docs/MAPBOX.md:170 (412 em 18/12 e 245 em 19/12) e tabela 'Custo estimado' (2.500 grátis)…]
- **Escopo — fazer:**
  1. Cruzar `geo_usage` de 18 e 19/12 com horário, usuário e execuções de testes de tela e de carga.
  2. Registrar a origem e, se for teste automático, abrir o item em "Achados fora de escopo" com o arquivo.
- **Escopo — NÃO fazer:** não bloquear nada.
- **Arquivos/objetos esperados:** `docs/MAPBOX.md`
- **Checklist de conclusão:**
  - [ ] Consulta por hora e por usuário anexada
  - [ ] Origem registrada: teste automático, pessoa ou desconhecida
  - [ ] Resultado registrado no plano + decisão de fluxo: seguir para E048 / fechar item / reabrir a etapa de origem
  - [ ] Inventário atualizado: 153 → resolvido (E047)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E048 — Preparar a fila: trabalho travado aparece e aviso ao motorista ganha tipo próprio

- **Rastreio:** 716 (`itens.csv` de 14/12) · OBS-N-02 (docs/ANALISE_EXAUSTIVA_E_PLANO_INTEGRACAO_2026-11-21.md:351 (3.4) e :449 (B36))
- **Onda / ordem:** Onda 3 · sem dependência direta · paralelizável com E045, E046, E047, E049
- **Objetivo de negócio:** nenhum envio perdido some da lista, e o aviso ao motorista pode sair pela fila.
- **Tipo:** banco (DDL/RLS/rotina) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **716:** Jobs que esgotam as tentativas pelo caminho normal já entram na lista de esgotados com motivo. O job que morre travado é marcado como falho por outro caminho, sem a marca, e some do filtro 'Esgotados'. [supabase/migrations/20261220000000_job_queue_dead_letter.sql (ledger 287) e src/hooks/useJobQueue.ts:141-143…]
  - **OBS-N-02:** A avaliação do motorista e as notificações internas já vão para a fila, mas o aviso ao motorista (WhatsApp ou SMS) é enviado dentro do próprio webhook. Com os canais ligados, um provedor lento segura a resposta por até 15 s por tentativa, e a… [supabase/functions/lalamove-webhook/index.ts:568-590 (notifyDriverEvent aguarda notifyDriver) com await em…]
- **Escopo — fazer:**
  1. Migration que recria process_job_queue preenchendo dead_lettered_at e dead_letter_reason quando attempts + 1 >= max_attempts, e corrige as linhas FAILED sem marca.
  2. Caso novo em supabase/tests cobrindo job travado.
  3. Migration que acrescenta o tipo de job, no molde de `20261209211000_message_fallback_job_type.sql`.
- **Escopo — NÃO fazer:** não reexecutar os trabalhos antigos; não mudar os tipos existentes.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo); `supabase/tests/run.sh`; `supabase/migrations/20261209211000_message_fallback_job_type.sql`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (consulta; cópia em local privado se houver dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `bash supabase/tests/run.sh` → verde com o caso de job travado
  - [ ] `SELECT count(*) FROM job_queue WHERE status='FAILED' AND attempts>=max_attempts AND dead_lettered_at IS NULL` → 0
  - [ ] `SELECT enfileirar_job` com o tipo novo em banco descartável → aceito; tipo inexistente → recusado
  - [ ] Versão aplicada aparece em `supabase/migrations-ledger.txt`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 716 → resolvido (E048)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois e versão aplicada.
- **Rollback:** aplicar o SQL de volta da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).
