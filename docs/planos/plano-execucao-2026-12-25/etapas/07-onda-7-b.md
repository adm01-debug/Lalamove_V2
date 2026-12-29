# Onda 7: a mensagem certa sai para o motorista, volta com recibo e não se repete

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E137 — Zapp: enviar uma vez só por identificador também para telefone

- **Repositório:** Zapp_Web_V2
- **Rastreio:** 382, 523 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 7 · depois de E136 · paralelizável com E131, E132, E134, E135
- **Objetivo de negócio:** repetir o pedido não manda a mensagem duas vezes.
- **Tipo:** banco (DDL/RLS/rotina) + edge function · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D04 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **382:** Pela porta única há proteção contra envio duplo, mas o Lalamove lê a resposta errado: 'já enviada' chega como falha e é gravada como erro. Pela entrada de número (a do motorista) não há proteção: repetir o pedido manda a mensagem duas vezes. [Zapp external-send-message/index.ts:944-990 devolve status 'failed' + error_code 'duplicate' +…]
  - **523:** A porta única grava trilha sem telefone. A entrada de número só escreve em log, e o identificador que o motor do Lalamove manda contém o telefone do motorista, que acaba no log do Zapp. [Zapp external_message_log (20261214120000:72) e integration-messages/index.ts:276-281 (loga…]
- **Escopo — fazer:**
  1. Migration aditiva para `external_message_log` aceitar público externo, com resumo do telefone no lugar do número.
  2. Usar na `integration-messages` a mesma reserva de envio da porta única.
  3. Mesmo identificador → resposta "já enviada"; corpo diferente → 409.
- **Escopo — NÃO fazer:** não gravar telefone em claro; não mudar a porta única.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo); `supabase/migrations/20261214120000_external_message_log.sql` ⚠ confirmar; `supabase/functions/integration-messages/index.ts`; `supabase/functions/integration-messages/index.test.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (consulta; cópia em local privado se houver dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Harness SQL do Zapp: mesmo identificador duas vezes → 1 linha
  - [ ] Teste: 2 chamadas iguais acionam o provedor 1 vez
  - [ ] Versão aplicada registrada no histórico de migrations do Zapp
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Deploy da edge no Zapp confirmado (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 382, 523 → resolvido (E137)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois e versão aplicada · link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** aplicar o SQL de volta da PR, com a mesma aprovação, e reverter a PR. reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E138 — Zapp: identificar cada sistema por chave e usar só a linha da logística

- **Repositório:** Zapp_Web_V2
- **Rastreio:** 525, 521, 384, 391, 534 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 7 · depois de E137 · paralelizável com E134, E135, E141, E142
- **Objetivo de negócio:** um problema é cortado num sistema só, e motorista não recebe pelo número comercial.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D04, D05 (seção 3) — bloqueia só os passos marcados com "espera"; o resto pode ser feito já
- **Contexto mínimo (da auditoria):** detalhe reservado (regra 12); partir da linha do item em `itens.csv`.
  - **521:** As portas exigem chave de servidor, então o navegador não consegue usá-las, mas ainda respondem à pergunta de permissão do navegador. Falta recusar explicitamente. [Zapp integration-messages/index.ts:369 e external-send-message chamam handleCors (_shared/validation.ts:230)…]
  - **391:** Linha desconectada já devolve o erro certo, que aciona o SMS. Falta considerar a pausa por excesso (429) e avisar o Lalamove quando a linha cai ou volta. [Zapp integration-messages/index.ts: 503 instance_unavailable quando status != connected…]
  - **534:** A consulta de saúde existe no Zapp, mas ninguém no Lalamove a usa e ela olha a primeira linha conectada, não a de logística. A consulta por mensagem não existe. [Zapp integration-messages/index.ts:349-365 e :382-394 (GET /messages/{id} = 404 not_found; pending sempre 0)…]
- **Escopo — fazer:**
  1. Aplicar na entrada de número a identificação e a recusa por cadastro da porta única (espera D04).
  2. Recusar chamada vinda de navegador (espera D04).
  3. Resolver a linha pela rota cadastrada do sistema (espera D05).
  4. Sem rota, usar a linha padrão; com linha pausada, responder indisponível (espera D05).
  5. Fazer a consulta de saúde olhar a mesma linha (espera D05).
- **Escopo — NÃO fazer:** manter a chave atual só durante a transição; não mudar as linhas cadastradas.
- **Arquivos/objetos esperados:** `supabase/functions/integration-messages/index.ts`; `supabase/functions/integration-messages/index.test.ts`; `supabase/functions/external-send-message/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste: sistema desligado → 403 sem envio; ativo → 202
  - [ ] Teste: pedido com `Origin` → 403
  - [ ] Teste: linha fora da rota → 403; pausada → 503; nenhuma das duas chama o provedor
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Deploy da edge no Zapp confirmado (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 525, 521, 384, 534 → resolvido (E138)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E139 — Zapp: limitar volume, ritmo e tamanho dos envios

- **Repositório:** Zapp_Web_V2
- **Rastreio:** 390, 522, 520 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 7 · depois de E138 · paralelizável com E135, E141, E142, E143
- **Objetivo de negócio:** uma rajada não derruba o número da empresa.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D04 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **390:** O Lalamove limita mensagens por motorista, mas ninguém limita o total por linha de WhatsApp nem espaça envios. Uma rajada pode levar a bloqueio do número. [Lalamove dispatch.ts DRIVER_RATE_LIMIT (6 em 10 min); Zapp integration-messages sem limite algum e…]
  - **522:** A porta única tem limite por sistema (600 por minuto); a entrada de número não tem nenhum. [Zapp external-send-message/index.ts:999-1016 rateLimitExceeded; integration-messages/index.ts sem contagem.]
  - **520:** Só o limite de texto (4096) vale dos dois lados. A imagem aceita até 12 MB em vez de 5, e não há 60 por minuto nem intervalo por número. [Zapp integration-messages/index.ts:57-58 (12 MB, 4096) e external-send-message/index.ts:999 (600/min)…]
- **Escopo — fazer:**
  1. 60 por minuto por sistema, teto por hora por linha e 10 s entre mensagens ao mesmo número, salvo cancelamento.
  2. Recusar imagem acima de 5 MB.
  3. Escrever os limites no contrato.
- **Escopo — NÃO fazer:** não limitar o atendimento humano.
- **Arquivos/objetos esperados:** `supabase/functions/integration-messages/index.ts`; `supabase/functions/integration-messages/index.test.ts`; `docs/integracoes/zapp-messaging-api.yaml`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Testes: 61ª no minuto → 429; segunda em 5 s ao mesmo número → 429; corpo de 8 MB → 413
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Deploy da edge no Zapp confirmado (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 390, 522, 520 → resolvido (E139)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E140 — Zapp: não enviar a quem pediu para sair, foi bloqueado ou não tem WhatsApp

- **Repositório:** Zapp_Web_V2
- **Rastreio:** 533, 527 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 7 · depois de E139 · paralelizável com E141, E142, E143, E144
- **Objetivo de negócio:** o sistema respeita a saída e aciona a reserva quando o número não tem WhatsApp.
- **Tipo:** edge function · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D04 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **533:** Nenhuma das duas portas consulta quem pediu para sair ou foi bloqueado no Zapp: o motorista que saiu por lá pode continuar recebendo. [Zapp: grep talkx_recipient_is_suppressed, talkx_blacklist e blocked_at em integration-messages e…]
  - **527:** O Zapp não confere se o número tem WhatsApp antes de enviar; número sem WhatsApp pode virar erro genérico e o SMS não entra. [Zapp integration-messages/index.ts:163-169 só mapeia 404 para invalid_number…]
- **Escopo — fazer:**
  1. Consultar a lista de saída e o bloqueio antes do envio; erro na consulta → não enviar.
  2. Consultar se o número tem WhatsApp, com prazo de 2 s e memória de 7 dias; falha nessa consulta não bloqueia.
- **Escopo — NÃO fazer:** não apagar quem saiu.
- **Arquivos/objetos esperados:** `supabase/functions/integration-messages/index.ts`; `supabase/functions/integration-messages/index.test.ts`; `supabase/functions/_shared/messaging/errors.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Testes: suprimido → 422 `recipient_opted_out`; sem WhatsApp → 422 `invalid_number`; nenhum chama o provedor
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Deploy da edge no Zapp confirmado (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 533, 527 → resolvido (E140)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E141 — Zapp: criar a fila de avisos de volta para o Lalamove

- **Repositório:** Zapp_Web_V2
- **Rastreio:** 353, 386, 352, 692 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 7 · depois de E137 · paralelizável com E135, E138, E139, E140
- **Objetivo de negócio:** nenhum recibo se perde no caminho.
- **Tipo:** banco (DDL/RLS/rotina) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D04, D40 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **353:** Não existe no Zapp o disparador que avisa o Lalamove (assinado, com repetição). O lado de cá está pronto e nunca recebe nada: toda mensagem fica em 'enviado'. [Zapp: sem pasta integration-callbacks; grep zapp-callback e x-zapp-signature só em docs e plano…]
  - **386:** O Lalamove já exige a assinatura e aceita troca sem queda; no Zapp não há onde guardar nem usar o segredo do retorno. [Lalamove zapp-callback/index.ts (ZAPP_CALLBACK_SECRET e _PREVIOUS)…]
  - **352:** O Zapp não registra em lugar nenhum que uma mudança de status pertence a uma mensagem do Lalamove. Pela entrada de número, a mensagem nem é gravada, então o recibo do WhatsApp se perde. [Zapp: integration-messages/index.ts só faz console.log (:276,:337)…]
  - **692:** O registro de envios da porta única cresce sem limpeza. A fila de avisos (353) deve nascer com prazo. [Zapp: nenhuma migration apaga external_message_log (só 20261214120000…]
- **Escopo — fazer:**
  1. Tabela da fila com sequência por mensagem e sem acesso de usuário.
  2. Endereço de retorno por sistema e referência ao segredo no cofre, nunca o valor.
  3. Limpeza dos avisos entregues e dos detalhes antigos nos prazos de D40.
- **Escopo — NÃO fazer:** não pôr gatilho na tabela de mensagens.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo)
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (consulta; cópia em local privado se houver dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Harness SQL: usuário comum lê 0 linhas; entregue além do prazo sai; pendente fica
  - [ ] Versão aplicada registrada no histórico de migrations do Zapp
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 692 → resolvido (E141)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois e versão aplicada.
- **Rollback:** aplicar o SQL de volta da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E142 — Zapp: devolver ao Lalamove o recibo assinado de cada mensagem

- **Repositório:** Zapp_Web_V2
- **Rastreio:** 353, 392, 535, 536, 538, 352 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 7 · depois de E141 · paralelizável com E135, E138, E139, E140
- **Objetivo de negócio:** o Lalamove passa a saber o que foi entregue, lido ou falhou.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D04 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **353:** Não existe no Zapp o disparador que avisa o Lalamove (assinado, com repetição). O lado de cá está pronto e nunca recebe nada: toda mensagem fica em 'enviado'. [Zapp: sem pasta integration-callbacks; grep zapp-callback e x-zapp-signature só em docs e plano…]
  - **392:** A tradução dos recibos do WhatsApp para enviado/entregue/lido/falhou já existe dentro do Zapp; falta usá-la no aviso ao Lalamove. [Zapp: _shared/evolution-webhook-msg-handlers.ts:106-108 statusMap; sem emissor externo.]
  - **535:** Na resposta imediata o código do erro já é fixo; a falha que acontece depois (recibo ERROR) não é avisada ao Lalamove. [Zapp integration-messages/index.ts:46-56; recibos ERROR tratados só internamente…]
  - **536:** O Lalamove não deixa status voltar atrás e grava a sequência recebida, mas não a usa para decidir. No Zapp não há numeração. [Lalamove payload.ts:331-349 nextStatus e ledger.ts:366 provider_sequence só gravado; Zapp sem coluna sequence.]
  - **538:** Os testes nascem com o disparador, que ainda não existe. [Zapp: sem pasta integration-callbacks; Lalamove tem zapp-callback/security.test.ts como referência da…]
  - **352:** O Zapp não registra em lugar nenhum que uma mudança de status pertence a uma mensagem do Lalamove. Pela entrada de número, a mensagem nem é gravada, então o recibo do WhatsApp se perde. [Zapp: integration-messages/index.ts só faz console.log (:276,:337)…]
- **Escopo — fazer:**
  1. Edge chamada a cada minuto que pega avisos pendentes sem repetir, assina e envia.
  2. Repetir em 1, 5, 15 e 60 min; após 8 falhas, marcar como morto.
  3. Traduzir os status com a tabela que já existe e mandar sequência e código de erro da lista.
  4. No tratamento do recibo, procurar o identificador no registro de envios e enfileirar para o sistema dono.
- **Escopo — NÃO fazer:** não mandar o corpo de erro do provedor; não gerar aviso de conversa comum.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/webhook-signature.ts`; `supabase/config.toml`; `supabase/functions/_shared/evolution-webhook-msg-handlers.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Pelo menos 5 testes: assinatura aceita pelo verificador do Lalamove, repetição, aviso morto, ordem e endereço sem https recusado
  - [ ] Teste: recibo de mensagem do Lalamove → 1 aviso; de conversa comum → 0
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Deploy da edge no Zapp confirmado (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 353, 392, 535, 536, 538, 352 → resolvido (E142)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E143 — Zapp: devolver a resposta do motorista, com foto e localização

- **Repositório:** Zapp_Web_V2
- **Rastreio:** 354, 541 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 7 · depois de E133, E142 · paralelizável com E138, E139, E140, E148
- **Objetivo de negócio:** confirmação, problema e foto chegam ao pedido.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D04 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **354:** A resposta do motorista fica só no Zapp; o Lalamove não recebe confirmação, problema, foto nem localização. [Zapp: nenhuma emissão em _shared/evolution-webhook-messages.ts (grep lalamove/integration = 0)…]
  - **541:** O Zapp guarda a mídia recebida, mas não gera link temporário para o Lalamove, porque o encaminhamento não existe. [Zapp: bucket whatsapp-media usado em evolution-api e recover-message-media; sem emissor…]
- **Escopo — fazer:**
  1. Se o telefone recebeu algo do Lalamove nas últimas 24 h, enfileirar a resposta.
  2. Gerar o endereço temporário da mídia na hora do disparo e copiar a prova para o bucket do Lalamove.
- **Escopo — NÃO fazer:** falha aqui não pode derrubar o recebimento do Zapp.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/evolution-webhook-messages.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Responder "1" cria linha de entrada com o pedido preenchido
  - [ ] Foto abre no Lalamove depois de 24 h
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Deploy da edge no Zapp confirmado (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 354, 541 → resolvido (E143)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E144 — Zapp: avisar quando a linha cai, quando alguém sai e quando um atendente responde

- **Repositório:** Zapp_Web_V2
- **Rastreio:** 394, 391, 396, 540 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 7 · depois de E143 · paralelizável com E140, E145, E147, E148
- **Objetivo de negócio:** o Lalamove acompanha o que acontece fora dele.
- **Tipo:** edge function · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D04, D40 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **394:** O Lalamove aceita, grava e alerta quando o canal cai, mas nada no Zapp envia esse aviso. Se o WhatsApp da logística cair, o painel continua sem saber por esse caminho. [supabase/functions/zapp-callback/payload.ts:18-25; index.ts:125-147; _shared/messaging/ops-alerts.ts:104-170…]
  - **391:** Linha desconectada já devolve o erro certo, que aciona o SMS. Falta considerar a pausa por excesso (429) e avisar o Lalamove quando a linha cai ou volta. [Zapp integration-messages/index.ts: 503 instance_unavailable quando status != connected…]
  - **396:** O Lalamove trata o descadastro, mas o Zapp não envia contact.optout e ainda considera "cancelar" como pedido de saída. Motorista que cancela uma corrida pode ser descadastrado no Zapp. [supabase/functions/_shared/messaging/inbound.ts:35-60 (CANCELAR fora de propósito)…]
  - **540:** Quando um atendente responde o motorista pelo Zapp, o Lalamove não fica sabendo. E, mesmo avisado, hoje só marcaria a hora, sem guardar o texto. [Zapp: message-delivery sem emissão externa; Lalamove ledger.ts applyCallback (outbound_manual só grava…]
- **Escopo — fazer:**
  1. Enfileirar mudança de estado da linha, saída do contato e resposta humana.
  2. Tirar "cancelar" da regra de saída nas conversas da logística, conforme D40.
  3. No Lalamove, gravar a resposta humana como linha própria.
- **Escopo — NÃO fazer:** não mudar as campanhas sem D40.
- **Arquivos/objetos esperados:** `supabase/functions/connection-health-check/index.ts`; `supabase/functions/message-delivery/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Derrubar a linha de teste cria `channel.status` no Lalamove
  - [ ] "cancelar" de motorista de teste não o descadastra
  - [ ] Resposta de atendente aparece no histórico do pedido
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Deploy da edge no Zapp confirmado (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 394, 391, 396, 540 → resolvido (E144)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E145 — Zapp: identificar o motorista e manter o robô fora da conversa

- **Repositório:** Zapp_Web_V2
- **Rastreio:** 388, 397 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 7 · depois de E143 · paralelizável com E144, E146, E148, E149
- **Objetivo de negócio:** o atendente sabe com quem fala e o robô comercial não responde motorista.
- **Tipo:** banco (DDL/RLS/rotina) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D04 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **388:** Ao escrever para um motorista novo, o Zapp não cria nem etiqueta o contato, e a conversa enviada não aparece no inbox. O contato só nasce, sem identificação, quando ele responde. [Zapp: integration-messages não toca contacts nem messages; mirrorToInbox só espelha contato já existente…]
  - **397:** O robô do Zapp vem desligado e só responde em conexão com fluxo ativo. Não há regra que proteja o contato de motorista se a linha for compartilhada com o comercial. [Zapp: _shared/evolution-webhook-messages.ts:614-621 e :872-915 (flag + fluxo ai_l1 por conexão + pausa por…]
- **Escopo — fazer:**
  1. Função que acha ou cria o contato com etiqueta do Lalamove, sem mudar nome ou dono de contato existente.
  2. Espelhar a mensagem na caixa de entrada.
  3. Sair cedo do robô quando houver a etiqueta.
- **Escopo — NÃO fazer:** falha no espelho não desfaz o envio.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo); `supabase/functions/integration-messages/index.ts`; `supabase/functions/_shared/evolution-webhook-messages.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (consulta; cópia em local privado se houver dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Harness: cliente existente mantém nome e dono; número novo cria 1 contato
  - [ ] Teste: contato com etiqueta → 0 chamada ao robô
  - [ ] Versão aplicada registrada no histórico de migrations do Zapp
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Deploy da edge no Zapp confirmado (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 388, 397 → resolvido (E145)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois e versão aplicada.
- **Rollback:** aplicar o SQL de volta da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E146 — Zapp: mostrar entrega e avisos parados por sistema, e trocar chave pela tela

- **Repositório:** Zapp_Web_V2
- **Rastreio:** 691, 537, 524 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 7 · depois de E144 · paralelizável com E145, E147, E148, E149
- **Objetivo de negócio:** dá para ver e resolver sem chamar ninguém.
- **Tipo:** código-front · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D04 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **691:** A tela do Zapp mostra envios e falhas por sistema; não mostra % entregue, % lido nem avisos parados, e não conta os envios pela entrada de número. [Zapp src/pages/admin-telemetria/ExternalEcosystemPanel.tsx e src/hooks/admin/useExternalEcosystem.ts…]
  - **537:** O Lalamove já alerta falha acima de 20% na última hora e o Zapp lista as últimas falhas na tela; falta o Zapp avisar sozinho quando os avisos ao Lalamove param de sair. [Lalamove _shared/messaging/ops-alerts.ts:27,41,381; Zapp useExternalEcosystem.ts (20 falhas recentes) e…]
  - **524:** Já existe tela no Zapp com sistemas, chaves ativas, envios e falhas, só para leitura. Criar, trocar e desligar chave ainda é por chamada técnica, e a tela não exige segundo fator. [Zapp src/pages/admin-telemetria/ExternalEcosystemPanel.tsx e src/hooks/admin/useExternalEcosystem.ts…]
- **Escopo — fazer:**
  1. Somar entregues, lidos e avisos mortos por sistema, com filtro de período.
  2. Criar um alerta por sistema quando houver aviso morto ou mais de 20% de falha.
  3. Botões para gerar chave nova, mostrada uma vez, e desligar o sistema, com segundo fator.
- **Escopo — NÃO fazer:** não mostrar chave antiga.
- **Arquivos/objetos esperados:** `src/pages/admin-telemetria/ExternalEcosystemPanel.tsx`; `src/hooks/admin/useExternalEcosystem.ts`; `supabase/functions/external-send-message/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Vitest: 10 envios, 8 entregues, 1 morto → "80%" e "1 parado"
  - [ ] Chamada sem segundo fator → 403
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Deploy da edge no Zapp confirmado (id registrado)
  - [ ] Em produção: o painel mostra os números do Lalamove (captura ou log)
  - [ ] Inventário atualizado: 691, 537, 524 → resolvido (E146)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).
