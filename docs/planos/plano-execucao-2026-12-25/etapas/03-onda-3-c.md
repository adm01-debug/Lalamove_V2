# Onda 3: avisos, alertas e rotinas automáticas funcionam e avisam quando param

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E057 — Pôr um vigia de fora que avisa se o sistema cair

- **Rastreio:** 407 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 3 · depois de E042 · paralelizável com E054, E056, E058, E059
- **Objetivo de negócio:** a queda chega ao responsável em minutos, não pela reclamação.
- **Tipo:** configuração/segredo/painel · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D24 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **407:** Nada fora do próprio sistema avisa se o site ou as edges caírem. Todos os checks existentes dependem do mesmo Supabase que se quer vigiar. [Os 11 workflows de .github/workflows não fazem checagem periódica de disponibilidade…]
- **Escopo — fazer:**
  1. Criar monitor externo (plano gratuito basta) para https://lalamove-v2.vercel.app e para o OPTIONS de lalamove-webhook, a cada 5 min, com aviso no WhatsApp ou e-mail do responsável.
  2. Documentar no runbook e corrigir o checklist.
- **Escopo — NÃO fazer:** não usar serviço pago sem aprovação.
- **Arquivos/objetos esperados:** `docs/LOGGING_AND_HEALTH.md`; `docs/RUNBOOK_LALAMOVE.md`; `SECURITY_CHECKLIST.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Monitor ativo para o site e para a entrada de eventos, a cada 5 min
  - [ ] Apontar o monitor para um endereço de teste fora do ar gera aviso em até 10 min
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 407 → resolvido (E057)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E058 — Capturar no serviço escolhido os erros que quebram a tela

- **Rastreio:** 406 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 3 · depois de E023 · paralelizável com E055, E056, E057, E060
- **Objetivo de negócio:** a equipe sabe do erro antes de o usuário ligar.
- **Tipo:** código-front · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D24 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **406:** Não há captura central de erro: quando uma tela ou uma edge quebra em produção, ninguém é avisado na hora. [grep -rniE sentry src supabase/functions = 0; package.json sem dependência de rastreio de erro.]
- **Escopo — fazer:**
  1. Ligar a captura só no front (ErrorBoundary e rejeições), carregada depois da tela.
  2. Tirar telefone, endereço e nome do evento.
  3. Liberar o domínio na política de conteúdo de `vercel.json`.
- **Escopo — NÃO fazer:** não ligar gravação de tela.
- **Arquivos/objetos esperados:** `src/main.tsx`; `src/utils/logger.ts`; `package.json`; `vercel.json`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Erro de teste em preview aparece no serviço em até 1 min, sem dado pessoal
  - [ ] `node scripts/ci/bundle-budget.mjs` → dentro do teto
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: erro de teste em produção aparece no serviço (captura ou log)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E059 — Capturar também os erros das três funções críticas do servidor

- **Rastreio:** 406 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 3 · depois de E041, E049, E058 · paralelizável com E056, E057, E060, E061
- **Objetivo de negócio:** falha no recebimento, na fila ou no envio gera aviso.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D24 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **406:** Não há captura central de erro: quando uma tela ou uma edge quebra em produção, ninguém é avisado na hora. [grep -rniE sentry src supabase/functions = 0; package.json sem dependência de rastreio de erro.]
- **Escopo — fazer:**
  1. Módulo em `_shared` que envia o erro sem dado pessoal, usado em `lalamove-webhook`, `job-worker` e `send-notification`.
- **Escopo — NÃO fazer:** não travar a edge se o serviço estiver fora.
- **Arquivos/objetos esperados:** `supabase/functions/lalamove-webhook/index.ts`; `supabase/functions/job-worker/index.ts`; `supabase/functions/send-notification/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste: serviço fora do ar não muda a resposta da edge
  - [ ] Erro provocado em cada uma das três aparece no serviço
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 406 → resolvido (E059)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E060 — Fazer o painel de saúde funcionar em qualquer domínio liberado

- **Rastreio:** OBS-B-02 (B_edges.md §4 (CORS fora do corsFor), reconferido no HEAD em outras edges)
- **Onda / ordem:** Onda 3 · sem dependência direta · paralelizável com E057, E058, E059, E061
- **Objetivo de negócio:** o teste de mapas e a saúde não falham num segundo endereço do sistema.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **OBS-B-02:** O item 768 corrigiu só lalamove-gateway e lalamove-token-refresh. A check-external-api, chamada pelo navegador, responde sempre com a primeira origem permitida, então em um segundo domínio liberado a resposta é bloqueada e o painel de saúde e o… [supabase/functions/_shared/cors.ts:47-57 (corsHeaders @deprecated, reflete ORIGENS_PERMITIDAS[0])…]
- **Escopo — fazer:**
  1. Trocar corsHeaders por corsFor(req) nas quatro edges, seguindo as que já usam.
  2. Depois apagar corsHeaders de _shared/cors.ts.
- **Escopo — NÃO fazer:** não ampliar a lista de domínios.
- **Arquivos/objetos esperados:** `supabase/functions/check-external-api/index.ts`; `supabase/functions/mcp-query/index.ts`; `supabase/functions/sms-callback/index.ts`; `supabase/functions/zapp-callback/index.ts`; `supabase/functions/_shared/cors.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste: origem permitida diferente da primeira recebe o próprio cabeçalho; origem de fora, não
  - [ ] `grep -rn "corsHeaders" supabase/functions` → 0
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: OBS-B-02 → resolvido (E060)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E061 — Escrever quem é acionado e quem avisa quando o sistema cai

- **Rastreio:** 708, 709 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 3 · sem dependência direta · paralelizável com E056, E058, E059, E060
- **Objetivo de negócio:** na queda ninguém perde tempo procurando quem chamar.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D25 (seção 3) — bloqueia só os passos marcados com "espera"; o resto pode ser feito já
- **Contexto mínimo (da auditoria):**
  - **708:** Não há nomes nem telefones de quem é acionado em incidente. O manual de operação fala em 'plantão', mas não diz quem é. [docs/SECURITY.md (só security@promobrindes.com); docs/RUNBOOK_LALAMOVE.md:208-214 (escalonamento sem nomes).]
  - **709:** Não há plano que diga quem avisa equipe e clientes, por qual canal e em quanto tempo, quando há incidente. [grep 'comunicação de incidente|plano de comunicação' em docs não acha documento próprio…]
- **Escopo — fazer:**
  1. No runbook, escrever só os papéis e onde fica a lista privada com telefones (espera D25).
  2. Uma página com 3 níveis de gravidade, quem avisa, canal, prazo e mensagem modelo, incluindo vazamento de dado pessoal.
  3. Corrigir o fim ilegível de `docs/SECURITY.md`.
- **Escopo — NÃO fazer:** não gravar telefone nem e-mail pessoal: o repositório é público.
- **Arquivos/objetos esperados:** `docs/SECURITY.md`; `docs/RUNBOOK_LALAMOVE.md`; `docs/LGPD_SISTEMA.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `docs/RUNBOOK_LALAMOVE.md` aponta os papéis e o local da lista
  - [ ] E-mail de teste para a caixa de segurança citada em `docs/SECURITY.md` → respondido
  - [ ] Aprovação do dono registrada com data
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 708, 709 → resolvido (E061)
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E062 — Verificar a Onda 3 em produção

- **Rastreio:** 263, 151, 299 (`itens.csv` de 14/12) · OBS-N-02 (docs/ANALISE_EXAUSTIVA_E_PLANO_INTEGRACAO_2026-11-21.md:351 (3.4) e :449 (B36)) e os demais IDs da onda
- **Onda / ordem:** Onda 3 · depois de E041–E061 · sequencial
- **Objetivo de negócio:** provar que aviso e rotina rodam sem ninguém empurrar.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** fecha a onda: reúne E041–E061; os IDs acima são os de maior impacto.
- **Escopo — fazer:**
  1. Provocar um alerta de cada tipo ligado e seguir até a entrega.
  2. Conferir 24 h de execuções das rotinas tocadas.
- **Escopo — NÃO fazer:** não corrigir aqui o que falhar.
- **Arquivos/objetos esperados:** `supabase/functions/job-worker/index.ts`; `supabase/functions/job-worker/eta-cadence.test.ts`; `supabase/functions/lalamove-api/driverPosition.ts`; `supabase/functions/lalamove-webhook/index.ts`; `supabase/functions/lalamove-webhook/notificationQueue.ts`; `supabase/functions/_shared/messaging/notify-driver.ts`; `supabase/migrations/`; `src/components/webhooks/WebhookConfigPanel.tsx`; `supabase/functions/lalamove-token-refresh/index.ts`
- **Checklist de conclusão:**
  - [ ] 100% dos alertas de teste entregues
  - [ ] 0 rotina com falha em 24 h nas tocadas pela onda
  - [ ] Tabela etapa × resultado × prova
  - [ ] Resultado registrado no plano + decisão de fluxo: seguir para E063 / fechar item / reabrir a etapa de origem
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).
