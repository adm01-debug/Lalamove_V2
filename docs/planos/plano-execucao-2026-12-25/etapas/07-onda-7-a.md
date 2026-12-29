# Onda 7: a mensagem certa sai para o motorista, volta com recibo e não se repete

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E127 — Mandar motorista pela entrada que aceita telefone

- **Rastreio:** 351, 528 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 7 · depois de E050 · paralelizável com E133, E136, E137, E138
- **Objetivo de negócio:** o motorista recebe o WhatsApp, com texto e imagem.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D04 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **351:** A rota existe no Zapp, mas os dois lados se contradizem: com a porta única configurada, o Lalamove manda o telefone do motorista por ela e o Zapp recusa telefone avulso. Resultado: nenhum motorista recebe WhatsApp, e o SMS de reserva também não… [Lalamove zapp.ts:588-592,627 (recipients:[{phone}]) e docs/integracoes/zapp-lalamove.md:112-116 ('caminho…]
  - **528:** A rota de imagem existe no Zapp e aceita o mapa embutido; falta o Lalamove chegar nela, porque com a porta única configurada a imagem é recusada antes. [Zapp integration-messages/index.ts:288-345 e teste :285; Lalamove zapp.ts:600-610 e :742-749.]
- **Escopo — fazer:**
  1. Escolher por destinatário: colaborador por e-mail e grupo vão pela porta única; só telefone vai pela entrada de número do Zapp.
  2. Trocar o teste que simula aceite por um que simule a recusa real.
  3. Permitir o canal só com a porta configurada.
- **Escopo — NÃO fazer:** não mudar o Zapp.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/channels/zapp.ts`; `supabase/functions/_shared/channels/zapp.test.ts`; `supabase/functions/send-notification/ligacao-porta-zapp.test.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `deno test --allow-all --no-check supabase/functions/_shared/channels/zapp.test.ts supabase/functions/send-notification/ligacao-porta-zapp.test.ts` → verde: telefone chama `/messages/send-text` e `/messages/send-media`; colaborador chama a porta única
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 351, 528 → resolvido (E127)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E128 — Entender os códigos de recusa do Zapp e tentar de novo quando couber

- **Rastreio:** 157, 382 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 7 · depois de E127 · paralelizável com E137, E138, E139, E140
- **Objetivo de negócio:** recusa vira ação certa: esperar, tentar SMS ou avisar alguém.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **157:** O Zapp já emite códigos estáveis na edge integration-messages, mas a porta única usa outros nomes (telefone_nao_aceito, colaborador_desconhecido, grupo_nao_cadastrado, duplicate...) que o Lalamove não conhece; quando todos os destinatários são… [Zapp integration-messages/index.ts:46 (códigos) e external-send-message/index.ts:543-553,771,846 (HTTP 400…]
  - **382:** Pela porta única há proteção contra envio duplo, mas o Lalamove lê a resposta errado: 'já enviada' chega como falha e é gravada como erro. Pela entrada de número (a do motorista) não há proteção: repetir o pedido manda a mensagem duas vezes. [Zapp external-send-message/index.ts:944-990 devolve status 'failed' + error_code 'duplicate' +…]
- **Escopo — fazer:**
  1. Ler `results[0].error_code` antes do status HTTP.
  2. Incluir os códigos da porta na tabela de ações e no contrato.
  3. Tratar "já enviada" como sucesso e "enviando" como pendente.
  4. Com ação `retry`, reagendar pela fila com espera crescente e limite de tentativas.
- **Escopo — NÃO fazer:** não tentar de novo aqui (etapa E128); não repetir resultado ambíguo.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/channels/zapp.ts`; `supabase/functions/_shared/channels/zapp.test.ts`; `supabase/functions/_shared/messaging/router.ts`; `docs/integracoes/zapp-messaging-api.yaml`; `scripts/ci/contrato-zapp.mjs`; `supabase/functions/_shared/messaging/notify-driver.ts`; `supabase/functions/_shared/messaging/notify-driver.test.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste: HTTP 400 com `telefone_nao_aceito` preserva o código e aciona a reserva
  - [ ] Teste: `duplicate` com estado enviado → sucesso
  - [ ] `node scripts/ci/contrato-zapp.mjs` → 0
  - [ ] Teste: 429 agenda nova tentativa com o mesmo identificador; após o limite, marca falha
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 157 → resolvido (E128)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E129 — Não mandar SMS quando não se sabe se o WhatsApp saiu

- **Rastreio:** 393 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 7 · depois de E128 · paralelizável com E133, E136, E137, E138
- **Objetivo de negócio:** o motorista não recebe em dobro e não se paga SMS à toa.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **393:** Quando o tempo esgota, ninguém marca 'incerto'. O Lalamove trata como linha fora do ar e manda SMS na hora, mesmo que o WhatsApp tenha saído: contraria a regra escrita de não reenviar resultado ambíguo. [Lalamove zapp.ts:395-405 networkFailure -> instance_unavailable (fallback) também no timeout de 15 s…]
- **Escopo — fazer:**
  1. Tempo esgotado depois do envio vira "sem confirmação" e fica incerto.
  2. Só o cancelamento usa SMS nesse caso.
  3. Falha de conexão antes do envio continua acionando a reserva.
- **Escopo — NÃO fazer:** não mudar o prazo de 15 s.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/channels/zapp.ts`; `supabase/functions/_shared/channels/zapp.test.ts`; `supabase/functions/_shared/messaging/notify-driver.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste: interrupção após o envio → incerto e 0 SMS em DRIVER_ASSIGNED; 1 SMS em ORDER_CANCELLED
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 393 → resolvido (E129)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E130 — Mandar o texto quando a imagem falhar e o link inteiro no SMS

- **Rastreio:** 305, 246 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 7 · depois de E059, E129 · paralelizável com E133, E134, E135, E137
- **Objetivo de negócio:** o aviso chega mesmo sem o mapa, e o cliente consegue abrir o acompanhamento.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D06 (seção 3) — bloqueia só os passos marcados com "espera"; o resto pode ser feito já
- **Contexto mínimo (da auditoria):**
  - **305:** O mapa em imagem só chega pelo caminho direto. Pela porta única é sempre recusado, porque a imagem vai embutida e a porta só aceita endereço de até 2048 caracteres; nesse caso nem o texto do aviso sai. [zapp.ts:570-610 (media_unsupported_by_port) e send-notification/index.ts:1512-1514 (sem segunda tentativa em…]
  - **246:** Não há link curto. E há um defeito junto: o link vai no fim do texto e o corte de 320 caracteres remove justamente o fim, então em mensagem longa o link chega cortado, ao contrário do que o comentário promete. [supabase/functions/send-notification/sms-dispatch.ts:34-50 (link por último) e _shared/channels/sms.ts…]
- **Escopo — fazer:**
  1. Quando a imagem for recusada, reenviar com o mesmo texto.
  2. Reservar o tamanho do link e cortar só o texto antes dele (espera D06).
  3. Registrar na etapa 125 do plano de mensageria se o link longo foi aceito (espera D06).
- **Escopo — NÃO fazer:** não criar bucket novo; não criar encurtador sem D06.
- **Arquivos/objetos esperados:** `supabase/functions/send-notification/index.ts`; `docs/integracoes/zapp-lalamove.md`; `supabase/functions/send-notification/sms-dispatch.ts`; `supabase/functions/send-notification/sms-dispatch.test.ts`; `supabase/functions/_shared/channels/sms.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste: imagem recusada gera 1 envio de texto
  - [ ] Teste: mensagem de 500 caracteres termina com o link inteiro
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 305, 246 → resolvido (E130)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E131 — Fazer o aviso interno chegar ao grupo do WhatsApp

- **Rastreio:** 304 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 7 · depois de E130 · paralelizável com E133, E134, E135, E136
- **Objetivo de negócio:** a logística vê o alerta no grupo que já usa.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D02 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **304:** O aviso interno por Slack depende do secret. O caminho novo por grupo do WhatsApp não funciona: o Lalamove manda o código do grupo (JID) e o Zapp só aceita o apelido cadastrado, então todo aviso em grupo é recusado. [send-notification/index.ts:1803 (Slack) e :1616-1621 (grupo sem groupKey)…]
- **Escopo — fazer:**
  1. Aceitar o apelido do grupo no campo de grupos e repassá-lo.
  2. Recusar código cru com erro claro.
  3. Cadastrar o grupo no Zapp e testar.
- **Escopo — NÃO fazer:** não apagar o caminho do Slack.
- **Arquivos/objetos esperados:** `supabase/functions/send-notification/index.ts`; `supabase/functions/_shared/channels/zapp.ts`; `src/pages/AlertConfigurationsPage.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste "grupo sai por apelido" → verde
  - [ ] Teste do cartão em `/alert-configurations` → mensagem no grupo
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 304 → resolvido (E131)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E132 — Aceitar celular sem o nono dígito e tirar o telefone do identificador

- **Rastreio:** 526, 523 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 7 · depois de E128, E131 · paralelizável com E133, E134, E135, E136
- **Objetivo de negócio:** número antigo recebe mensagem e o telefone não fica em registro técnico.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **526:** O telefone é normalizado com DDI 55 antes do envio, mas celular antigo sem o nono dígito é recusado, ao contrário do que a nota do CSV diz. Mensagem para número nesse formato não sai. [supabase/functions/_shared/phone.ts:62-95 (10 dígitos começando em 6-9 devolve null) e phone.test.ts:55…]
  - **523:** A porta única grava trilha sem telefone. A entrada de número só escreve em log, e o identificador que o motor do Lalamove manda contém o telefone do motorista, que acaba no log do Zapp. [Zapp external_message_log (20261214120000:72) e integration-messages/index.ts:276-281 (loga…]
- **Escopo — fazer:**
  1. Em normalizePhone, inserir o 9 quando houver 10 dígitos e o assinante começar em 6 a 9, e ajustar o teste que hoje espera null.
  2. Fazer normalizeZappNumber usar normalizePhone e cair na regra atual só para grupo.
  3. Trocar os dígitos por um resumo curto em `router.ts`, mantendo o identificador estável por evento.
- **Escopo — NÃO fazer:** não alterar o cadastro; não mudar identificadores já gravados.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/phone.ts`; `supabase/functions/_shared/phone.test.ts`; `supabase/functions/_shared/channels/zapp.ts`; `supabase/functions/_shared/messaging/router.ts`; `supabase/functions/_shared/messaging/router.test.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `deno test --allow-all --no-check supabase/functions/_shared/phone.test.ts` → verde: 10 dígitos começando em 6 a 9 ganha o 9; fixo continua recusado
  - [ ] Teste: o identificador não contém os dígitos e é igual para o mesmo evento
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 526 → resolvido (E132)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E133 — Ligar a resposta do motorista à conversa certa

- **Rastreio:** 395 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 7 · depois de E111 · paralelizável com E131, E132, E134, E135
- **Objetivo de negócio:** a confirmação do motorista cai no pedido dele.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **395:** O Lalamove já liga a resposta à última mensagem pelo telefone, então o Zapp só precisa encaminhar. Mas há dois furos: o campo 'from' que o código espera não está no contrato, e o telefone é comparado ao pé da letra (com + aqui, só dígitos no Zapp)… [Lalamove: zapp-callback/index.ts lê payload.from; docs/integracoes/zapp-messaging-api.yaml message.inbound…]
- **Escopo — fazer:**
  1. Normalizar 'from' com o helper de telefone do projeto antes de buscar e gravar.
  2. Limitar a busca às últimas 24 h; citação tem prioridade.
  3. Declarar 'from' (obrigatório) em message.inbound no YAML e atualizar CONTRATO_SHA256.
- **Escopo — NÃO fazer:** não mudar o que cada resposta faz.
- **Arquivos/objetos esperados:** `supabase/functions/zapp-callback/index.ts`; `supabase/functions/zapp-callback/ledger.ts`; `supabase/functions/zapp-callback/ledger.test.ts`; `docs/integracoes/zapp-messaging-api.yaml`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste: remetente sem "+" acha a mensagem gravada com "+"; mensagem de 25 h atrás não casa
  - [ ] `node scripts/ci/contrato-zapp.mjs` → 0
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 395 → resolvido (E133)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E134 — Ensinar o motorista a sair já na primeira mensagem de WhatsApp

- **Rastreio:** 532 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 7 · depois de E129 · paralelizável com E132, E133, E135, E136
- **Objetivo de negócio:** a empresa cumpre a regra de saída também no WhatsApp.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D07 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **532:** No primeiro WhatsApp o motorista não é avisado de como parar de receber; esse aviso só existe no SMS. É mais simples fazer no Lalamove, dono dos textos. [Lalamove dispatch.ts withOptOutFooter só age em channel 'sms'; Zapp sem prefixo em integration-messages.]
- **Escopo — fazer:**
  1. Generalizar isFirstSmsToPhone para o canal whatsapp e marcar firstWhatsapp.
  2. withOptOutFooter acrescenta 'Promo Brindes - Logistica. Responda SAIR para nao receber mais.' só na primeira mensagem ao número.
  3. Testes.
- **Escopo — NÃO fazer:** não repetir o aviso nas mensagens seguintes.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/messaging/dispatch.ts`; `supabase/functions/_shared/messaging/dispatch.test.ts`; `supabase/functions/_shared/messaging/notify-driver.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste: a primeira mensagem ao número traz SAIR; a segunda, não
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 532 → resolvido (E134)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E135 — Testar a ligação com o Zapp a cada 5 minutos

- **Rastreio:** 546, 534 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 7 · depois de E060, E129 · paralelizável com E133, E134, E136, E137
- **Objetivo de negócio:** credencial errada aparece antes da primeira falha.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **546:** Os alertas de mensageria existem e o agendamento está ativo. Falta testar a conexão: a função de saúde do Zapp está pronta e ninguém a chama, então canal com credencial errada só aparece depois de falhas. [supabase/functions/_shared/channels/zapp.ts:916-930 (health sem chamador)…]
  - **534:** A consulta de saúde existe no Zapp, mas ninguém no Lalamove a usa e ela olha a primeira linha conectada, não a de logística. A consulta por mensagem não existe. [Zapp integration-messages/index.ts:349-365 e :382-394 (GET /messages/{id} = 404 not_found; pending sempre 0)…]
- **Escopo — fazer:**
  1. Com WhatsApp ligado, chamar `health()` com prazo curto e abrir MESSAGING_CHANNEL_DOWN na falha.
  2. Usar a mesma consulta em `check-external-api`, no lugar do teste da Evolution.
- **Escopo — NÃO fazer:** não repetir alerta aberto.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/messaging/ops-alerts.ts`; `supabase/functions/_shared/messaging/ops-alerts.test.ts`; `supabase/functions/check-external-api/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste: resposta desconectada → 1 alerta; duas rodadas → 1 alerta
  - [ ] Painel de saúde mostra o estado do Zapp
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 546 → resolvido (E135)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E136 — Unificar o contrato com o Zapp e reescrever o guia de mensagens

- **Rastreio:** 518, 519, 693, 517, 62 (`itens.csv` de 14/12) · OBS-R-08 (anexo R, linha QA-065; anexo I §4 e achado 14; resíduo dos itens 24 e 52)
- **Onda / ordem:** Onda 7 · depois de E133 · paralelizável com E131, E132, E134, E135
- **Objetivo de negócio:** os dois sistemas e quem os mantém leem a mesma verdade.
- **Tipo:** documentação · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **518:** O contrato promete cinco tipos de mensagem; o Zapp entrega dois (texto e imagem). Localização, contato e escolha existem só no Lalamove, sem ninguém que os chame, e os textos atuais já cobrem com link de mapa, contato e opções numeradas. [Lalamove zapp.ts:800,824,847 sem chamador (grep em supabase/functions e src só acha testes)…]
  - **519:** A cópia existe nos dois repositórios, mas é outro documento: hash, versão (1 aqui, 1.0.0 lá) e rotas diferentes, e o CI do Zapp não confere nada. A trava só funciona de um lado. [sha256 Lalamove 465c2adc... (= CONTRATO_SHA256) x Zapp cfc36fff...; grep contrato-zapp no Zapp = 0…]
  - **693:** O Zapp tem o contrato e o guia do canal, mas não um roteiro do Lalamove: gerar e trocar chave, amarrar a linha, ler falhas e o que fazer quando o aviso não volta. [Zapp docs/integracoes/ contém canal-mensagens-zapp.md e zapp-messaging-api.yaml; não há lalamove.md.]
  - **517:** Os dois documentos se contradizem. O do Lalamove diz que telefone funciona na porta, aceita código cru de grupo, manda usar o segredo antigo e lista como pendente o que já existe; o do Zapp diz o contrário. O Zapp também não tem o mapa de donos nem… [Lalamove docs/integracoes/zapp-lalamove.md:80-86,98-118 (e linha duplicada em 'correlation')…]
  - **OBS-R-08:** O runbook diz que notification_messages é escrito só pelo zapp-callback e que a tela de histórico está pendente; as duas afirmações são falsas. Também não diz que o alerta sai pela Evolution quando o Zapp não está configurado. [docs/agentes/mensageria.md:17-20 e :12 × supabase/functions/_shared/messaging/notify-driver.ts:316,494,561…]
  - **62:** O fallback por tempo está no código e o tipo de job já está em produção (ledger). Falta o provedor de SMS; e, como o Zapp ainda não devolve 'entregue/lido', ligar o SMS hoje faria todo WhatsApp gerar um SMS pago 10 min depois. O runbook ainda diz… [supabase/functions/job-worker/message-fallback.ts:97-105 só desiste se status delivered/read…]
- **Escopo — fazer:**
  1. No contrato, marcar como não implementados localização, contato, escolha e consulta de mensagem; incluir o que o Zapp já faz.
  2. Copiar igual para o Zapp, com conferência automática também lá.
  3. No Zapp, um roteiro curto da ligação com o Lalamove, sem valor de segredo.
  4. Descrever as duas entradas, a chave por sistema, a troca de chave e a lista real do que falta.
  5. Corrigir em `docs/agentes/mensageria.md` o registro de envios, a tela de histórico e a reserva por tempo.
  6. Acrescentar ao ADR 006 a decisão de 14/12.
- **Escopo — NÃO fazer:** não criar rota nova; não descrever segredo.
- **Arquivos/objetos esperados:** `docs/integracoes/zapp-messaging-api.yaml`; `scripts/ci/contrato-zapp.mjs`; `docs/integracoes/zapp-lalamove.md`; `docs/agentes/mensageria.md`; `docs/adr/006-zapp-gateway-mensageria.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `sha256sum` dos dois arquivos → iguais
  - [ ] `node scripts/ci/contrato-zapp.mjs` → 0 nos dois repositórios
  - [ ] `docs/integracoes/lalamove.md` existe no Zapp
  - [ ] `grep -nE "zik_|integration_clients|integration-delivery-worker|caminho legado" docs/integracoes/zapp-lalamove.md` → 0
  - [ ] `grep -n "não está no ar" -i docs/agentes/mensageria.md` → 0
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 518, 519, 693, 517, OBS-R-08 → resolvido (E136)
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).
