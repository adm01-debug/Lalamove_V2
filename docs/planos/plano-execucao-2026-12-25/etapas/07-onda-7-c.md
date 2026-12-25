# Onda 7: a mensagem certa sai para o motorista, volta com recibo e não se repete

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E147 — Mostrar o pedido ao lado da conversa no Zapp

- **Repositório:** Zapp_Web_V2
- **Rastreio:** 539 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 7 · depois de E145 · paralelizável com E144, E146, E148, E149
- **Objetivo de negócio:** o atendente responde o motorista sem trocar de sistema.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D04 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **539:** O atendente do Zapp não vê o pedido ao lado da conversa. A leitura do lado Lalamove devolve só mensagens, sem status, coleta e entrega. [Zapp: nenhum componente em src cita Lalamove no inbox; Lalamove zapp-callback/index.ts GET ?order_id=…]
- **Escopo — fazer:**
  1. No Lalamove, acrescentar o resumo do pedido à consulta por pedido.
  2. No Zapp, edge que faz a consulta com a chave no servidor e cartão no painel do contato.
- **Escopo — NÃO fazer:** nenhuma chave no navegador.
- **Arquivos/objetos esperados:** `src/components/inbox/ContactDetails.tsx`; `supabase/functions/lalamove-order-card/index.ts` (novo)
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Vitest do cartão com e sem pedido
  - [ ] 0 chamada direta do navegador ao Lalamove
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Deploy da edge no Zapp confirmado (id registrado)
  - [ ] Em produção: conversa de motorista de teste mostra o pedido (captura ou log)
  - [ ] Inventário atualizado: 539 → resolvido (E147)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E148 — Ligar os dois sistemas com as chaves de produção e provar com um recibo real

- **Rastreio:** 268, 386, 400, 9 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 7 · depois de E132, E138, E142 · paralelizável com E146, E147, E149, E150
- **Objetivo de negócio:** o canal de WhatsApp passa a existir e a mensagem não fica parada em "enviado".
- **Tipo:** configuração/segredo/painel + verificação (somente leitura) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D04 (seção 3) — bloqueia só os passos marcados com "espera"; o resto pode ser feito já
- **Contexto mínimo (da auditoria):**
  - **268:** Faltam as credenciais do Zapp no Lalamove. Atenção à ordem: se as variáveis da porta única forem cadastradas antes da correção do item 351, toda mensagem a motorista passa a ser recusada; e só com elas, sem ZAPP_API_URL/KEY, o canal nem liga. [zapp.ts:960-967 exige ZAPP_API_URL e ZAPP_API_KEY mesmo com a porta configurada…]
  - **386:** O Lalamove já exige a assinatura e aceita troca sem queda; no Zapp não há onde guardar nem usar o segredo do retorno. [Lalamove zapp-callback/index.ts (ZAPP_CALLBACK_SECRET e _PREVIOUS)…]
  - **400:** Checklist e rotação sem queda estão prontos no código. A troca real do segredo em produção é ação do dono no painel. [docs/SECURITY.md:131-133; supabase/functions/zapp-callback/security.test.ts:140-221…]
  - **9:** A edge está publicada com verify_jwt=false e valida HMAC, mas nenhum callback real assinado foi visto. O lado Zapp ainda não tem quem envie. [inventario/estado/banco.json (zapp-callback ACTIVE, verify_jwt false, versão 207, 21/12)…]
- **Escopo — fazer:**
  1. Gerar a chave do Lalamove no Zapp e gravar endereço e chave no Lalamove, nesta ordem: entrada de número, depois porta única (espera D04).
  2. Gravar o segredo do retorno nos dois lados (espera D04).
  3. Ensaiar uma troca sem queda com a variável do segredo anterior (espera D04).
  4. Enviar mensagem a um número interno e acompanhar o status.
- **Escopo — NÃO fazer:** não cadastrar a porta única antes de E127 publicada: toda mensagem a motorista seria recusada; não usar número de motorista real.
- **Arquivos/objetos esperados:** `docs/integracoes/zapp-lalamove.md`; `.env.example`; `docs/SECURITY.md`; `supabase/functions/zapp-callback/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `/health` com a chave → 200 e conectado
  - [ ] Teste de canal em `/alert-configurations` → recebido
  - [ ] Troca do segredo: retorno assinado com o anterior e com o novo → 200
  - [ ] `SELECT status FROM notification_messages WHERE id=<teste>` → delivered ou read
  - [ ] `zapp-callback` com assinatura errada → 401
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 268, 386, 400, 9 → resolvido (E148)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento · saída das consultas e comandos, com data e hora.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E149 — Pôr no ar a linha, a fila e a mensagem de ausência da logística

- **Rastreio:** 266, 267, 284, 285, 309 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 7 · depois de E138 · paralelizável com E146, E147, E148, E152
- **Objetivo de negócio:** o motorista sempre recebe resposta, sem risco para o número comercial.
- **Tipo:** configuração/segredo/painel · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D05, D07 (seção 3) — bloqueia só os passos marcados com "espera"; o resto pode ser feito já
- **Contexto mínimo (da auditoria):**
  - **266:** A escolha entre chip dedicado à logística e número comercial continua sem registro. Hoje, sem instância definida, o Zapp envia pela primeira conexão conectada, que pode ser a comercial. [docs/planos/PLANO_MENSAGERIA_MOTORISTAS_ZAPP_SMS_150_ETAPAS.md:74 e :120-123 sem decisão…]
  - **267:** Falta criar a conexão de logística no Zapp e amarrar o Lalamove a ela. A amarração já tem lugar pronto nas duas portas. [Zapp: tabela external_channel_routing lida em external-send-message/index.ts:727 e tela…]
  - **284:** Sem definição de quem responde os motoristas, em que horário e qual telefone de plantão. [docs/planos/PLANO_MENSAGERIA_MOTORISTAS_ZAPP_SMS_150_ETAPAS.md:136-139 etapa 5 aberta e linha Z4 sem decisão.]
  - **285:** A fila 'Logística' não está semeada no Zapp e nada separa resposta de motorista do atendimento comercial. O vínculo fila-conexão já existe no sistema. [Zapp: grep 'logística' em supabase/migrations não acha fila; vínculo em…]
  - **309:** O Zapp já tem mensagem automática de ausência por conexão, com horário e no máximo uma por contato a cada 24 h. Falta configurar para a conexão de logística com o telefone de plantão. [Zapp: supabase/functions/_shared/evolution-webhook-messages.ts:450 sendAwayMessageIfNeeded, chamada em :1476…]
- **Escopo — fazer:**
  1. Registrar a decisão na linha Z1 do plano de mensageria (espera D05).
  2. Criar a conexão no Zapp, ler o QR no chip e amarrar a rota do Lalamove a ela (espera D05).
  3. Registrar nomes, horário e plantão num local privado e a decisão na linha Z4 (espera D07).
  4. Criar no Zapp a fila Logística ligada à linha (espera D07).
  5. Cadastrar horário e mensagem de ausência com o plantão (espera D07).
- **Escopo — NÃO fazer:** não marcar como linha padrão; não gravar telefone neste repositório.
- **Arquivos/objetos esperados:** `docs/planos/PLANO_MENSAGERIA_MOTORISTAS_ZAPP_SMS_150_ETAPAS.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Conexão `connected` por 24 h
  - [ ] Rota do Lalamove aponta para ela
  - [ ] Mensagem de número interno cai na fila Logística
  - [ ] Mensagem fora do horário → 1 resposta automática em 24 h
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 266, 267, 284, 285, 309 → resolvido (E149)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E150 — Aprovar os 12 textos que o motorista recebe

- **Rastreio:** 159 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 7 · sem dependência direta · paralelizável com E146, E147, E148, E152
- **Objetivo de negócio:** a empresa fala com o motorista do jeito que quer.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D07 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **159:** Os textos M1 a M12 estão semeados e editáveis na tela, mas não há registro de aprovação do dono. [supabase/migrations/20261126120000_messaging_foundation.sql:264-287 e 20261222120000 (M10), ambas no ledger…]
- **Escopo — fazer:**
  1. Extrair os 12 textos para uma lista curta e submeter ao dono.
  2. Ajustar pela tela de modelos o que ele mudar e registrar a aprovação na etapa 77 do plano de mensageria.
- **Escopo — NÃO fazer:** não mudar variáveis dos textos.
- **Arquivos/objetos esperados:** `docs/planos/PLANO_MENSAGERIA_MOTORISTAS_ZAPP_SMS_150_ETAPAS.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Etapa 77 do plano de mensageria com "aprovado em <data>"
  - [ ] `SELECT key,version FROM message_templates WHERE is_active` → versões aprovadas
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 159 → resolvido (E150)
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E151 — Registrar o provedor de SMS e criar o preço por mensagem

- **Rastreio:** 283, 308 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 7 · depois de E111 · paralelizável com E145, E146, E147, E148
- **Objetivo de negócio:** o teto de gasto passa a ter com o que calcular.
- **Tipo:** código-front + banco (DDL/RLS/rotina) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D06 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **283:** Provedor de SMS sem escolha. Há três nomes na mesa: o Lalamove suporta Comtele e Zenvia, a tela oferece Twilio sem implementação (cai em silêncio no Comtele) e o plano do Zapp escolheu SMSDev. [_shared/channels/sms.ts smsChannelFromEnv e sms.test.ts:151 (twilio -> comtele)…]
  - **308:** O dono precisa fixar o teto, mas só isso não basta: todo SMS é registrado com custo zero, então o teto nunca é atingido. Falta o preço por SMS. [p_cost_cents: 0 em notify-driver.ts:631, job-worker/message-fallback.ts:201…]
- **Escopo — fazer:**
  1. Registrar a decisão nas linhas Z2 e Z3 do plano.
  2. Retirar "twilio" das opções da tela.
  3. Se for SMSDev, abrir trabalho próprio para o adaptador.
  4. Coluna de preço por parte de SMS em `messaging_settings`, padrão 0.
- **Escopo — NÃO fazer:** não mexer na regra do banco; não mudar o teto atual.
- **Arquivos/objetos esperados:** `src/hooks/useMessaging.ts`; `docs/planos/PLANO_MENSAGERIA_MOTORISTAS_ZAPP_SMS_150_ETAPAS.md`; `supabase/migrations/` (arquivo novo)
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (consulta; cópia em local privado se houver dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `grep -n twilio src/hooks/useMessaging.ts` → 0
  - [ ] `SELECT sms_price_cents_per_segment FROM messaging_settings` → valor aprovado
  - [ ] Versão aplicada aparece em `supabase/migrations-ledger.txt`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: a tela mostra só provedores suportados (captura ou log)
  - [ ] Inventário atualizado: 283 → resolvido (E151)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela · link da PR, aprovação, consultas de antes e depois e versão aplicada.
- **Rollback:** reverter a PR; a Vercel publica a reversão. aplicar o SQL de volta da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E152 — Registrar o custo de cada SMS, respeitar o teto e não gastar sem recibo

- **Rastreio:** 308, 62 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 7 · depois de E129, E130, E151 · paralelizável com E147, E148, E149, E150
- **Objetivo de negócio:** o gasto com SMS para no limite e não dobra cada WhatsApp.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D06 (seção 3) — bloqueia só os passos marcados com "espera"; o resto pode ser feito já
- **Contexto mínimo (da auditoria):**
  - **308:** O dono precisa fixar o teto, mas só isso não basta: todo SMS é registrado com custo zero, então o teto nunca é atingido. Falta o preço por SMS. [p_cost_cents: 0 em notify-driver.ts:631, job-worker/message-fallback.ts:201…]
  - **62:** O fallback por tempo está no código e o tipo de job já está em produção (ledger). Falta o provedor de SMS; e, como o Zapp ainda não devolve 'entregue/lido', ligar o SMS hoje faria todo WhatsApp gerar um SMS pago 10 min depois. O runbook ainda diz… [supabase/functions/job-worker/message-fallback.ts:97-105 só desiste se status delivered/read…]
- **Escopo — fazer:**
  1. Gravar partes × preço nos quatro pontos de envio (espera D06).
  2. Campo de preço ao lado do teto na aba Provedores (espera D06).
  3. Pular a reserva por tempo, com motivo registrado, se nenhum recibo chegou nas últimas 24 h.
- **Escopo — NÃO fazer:** não cortar o aviso de cancelamento; não mudar a reserva imediata.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/messaging/notify-driver.ts`; `supabase/functions/job-worker/message-fallback.ts`; `supabase/functions/_shared/messaging/manual.ts`; `supabase/functions/send-notification/index.ts`; `src/pages/messagingSettings/ProvidersTab.tsx`; `supabase/functions/job-worker/message-fallback.test.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste: preço 10 e 2 partes → custo 20
  - [ ] Teste: teto estourado corta, menos no cancelamento
  - [ ] Teste "sem recibo do Zapp não gasta SMS" → verde
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 308, 62 → resolvido (E152)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E153 — Ligar o provedor de SMS contratado e provar o ciclo completo

- **Rastreio:** 287, 288, 311, 398, 312 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 7 · depois de E130, E148, E152 · paralelizável com E144, E145, E146, E147
- **Objetivo de negócio:** quem não tem WhatsApp também é avisado.
- **Tipo:** configuração/segredo/painel · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D06 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **287:** Adaptadores Comtele e Zenvia prontos e a escolha da tela é respeitada; falta a conta contratada. [_shared/channels/sms.ts createComteleChannel, createZenviaChannel e smsChannelFromEnv; sms.test.ts:151.]
  - **288:** Chave, segredo do retorno e remetente do SMS não estão cadastrados (sem prova do contrário). [sms.ts lê SMS_PROVIDER_API_KEY e SMS_SENDER; sms-callback/index.ts recebe o retorno; plano etapa 122 aberta.]
  - **311:** O remetente do SMS só pode ser cadastrado depois do contrato. [sms.ts usa SMS_SENDER e manda vazio quando ausente (sender: config.sender ?? ''); plano etapa 123 aberta.]
  - **398:** A função está publicada em produção. Falta o segredo do provedor de SMS e apontar o webhook do provedor para ela, que dependem de contratar o SMS. [inventario/estado/banco.json (sms-callback ACTIVE, versão 151, 21/12)…]
  - **312:** O ciclo completo do SMS (envio, recibo, resposta e pedido de saída) só pode ser provado com provedor contratado; o recebimento já está pronto. [supabase/functions/sms-callback (index.ts, inbound.ts, convert.ts com testes); plano etapa 130 aberta.]
- **Escopo — fazer:**
  1. Cadastrar chave, remetente e segredo do retorno; apontar o retorno do provedor para `sms-callback`.
  2. Escolher o provedor na tela.
  3. Enviar a número interno, conferir recibo, responder "1" e depois "SAIR".
- **Escopo — NÃO fazer:** não contratar sem aprovação do custo.
- **Arquivos/objetos esperados:** `supabase/functions/sms-callback/index.ts`; `docs/planos/PLANO_MENSAGERIA_MOTORISTAS_ZAPP_SMS_150_ETAPAS.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Linha de SMS em `delivered` com o remetente cadastrado
  - [ ] "SAIR" bloqueia o próximo envio
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 287, 288, 311, 398, 312 → resolvido (E153)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E154 — Verificar a Onda 7 com número interno, de ponta a ponta

- **Rastreio:** 542, 351, 353, 395 (`itens.csv` de 14/12) e os demais IDs da onda
- **Onda / ordem:** Onda 7 · depois de E127–E153 · sequencial
- **Objetivo de negócio:** provar envio, recibo, resposta e reserva antes de falar com motorista de verdade.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D07 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):** fecha a onda: reúne E127–E153; os IDs acima são os de maior impacto.
- **Escopo — fazer:**
  1. O dono lê o QR da linha de teste do Zapp com um aparelho reserva.
  2. Rodar envio, recibo e resposta, e registrar a sequência.
- **Escopo — NÃO fazer:** não usar motorista real.
- **Arquivos/objetos esperados:** `e2e/fluxo-mensageria.e2e.ts`
- **Checklist de conclusão:**
  - [ ] Envio → `sent`, `delivered` e resposta ligados ao mesmo pedido de teste
  - [ ] 0 mensagem duplicada
  - [ ] Tabela etapa × resultado × prova
  - [ ] Resultado registrado no plano + decisão de fluxo: seguir para E155 / fechar item / reabrir a etapa de origem
  - [ ] Inventário atualizado: 542 → resolvido (E154)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).
