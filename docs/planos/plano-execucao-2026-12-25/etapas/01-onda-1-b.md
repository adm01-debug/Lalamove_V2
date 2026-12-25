# Onda 1: a tela para de prometer ou afirmar o que não acontece, e nada vence sem aviso

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E015 — Avisar com clareza quando a Lalamove estiver fora e guardar o rascunho

- **Rastreio:** 192 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 1 · depois de E014 · paralelizável com E012, E013, E016, E017
- **Objetivo de negócio:** o pedido digitado não se perde quando a Lalamove cai.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D36 (seção 3) — não bloqueia: esta etapa pode ser feita antes da resposta
- **Contexto mínimo (da auditoria):**
  - **192:** Mapbox tem reserva automática e a Lalamove ganhou disjuntor e chave de desligamento. Falta o modo degradado para o operador: com a Lalamove fora, a tela só mostra erro e o pedido se perde. A chave de desligamento também não tem linha no banco nem… [supabase/functions/_shared/resilienciaIntegracao.ts:14-17 e lalamove-api/index.ts:384-420 (commit 996a8af6…]
- **Escopo — fazer:**
  1. Traduzir `circuito_aberto` e `integracao_desativada` em `src/lib/edge-error.ts`, com o tempo de espera.
  2. Em `useOrderSubmission.ts`, manter os campos e o rascunho quando vier um desses códigos.
  3. Se D36 pedir fila de espera, registrar como trabalho próprio: não cabe nesta etapa.
- **Escopo — NÃO fazer:** não criar fila de pedidos.
- **Arquivos/objetos esperados:** `src/lib/edge-error.ts`; `src/components/orders/newOrder/useOrderSubmission.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `npx vitest run src/lib src/components/orders/newOrder` → verde com os dois códigos
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: com a integração desligada por flag em ambiente de teste, a tela preserva os campos (captura ou log)
  - [ ] Inventário atualizado: 192 → resolvido (E015)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E016 — Provar e corrigir a gravação na fila de aprovação de motoristas

- **Rastreio:** OBS-F-02 (F_fluxos.md, Fluxo 4, elo 9 (incidente → fila), reconferido no HEAD)
- **Onda / ordem:** Onda 1 · sem dependência direta · paralelizável com E013, E014, E015, E019
- **Objetivo de negócio:** todo motorista que precisa de análise aparece na fila, e o alerta só sai quando há pendência.
- **Tipo:** teste automatizado + edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **OBS-F-02:** O evaluate-driver grava a fila com conflito em (driver_id, order_id), mas o único índice com essas colunas é parcial (só linhas PENDING). O Postgres não aceita índice parcial sem repetir a condição, e o cliente não a envia, então a gravação deve… [supabase/functions/evaluate-driver/index.ts:590-613 (upsert onConflict 'driver_id,order_id'…]
- **Escopo — fazer:**
  1. Aplicar as migrations num Postgres descartável e repetir o `upsert` de `evaluate-driver` com conflito em `(driver_id, order_id)`.
  2. Registrar o resultado: aceita ou falha com 42P10.
  3. Deixar a prova como caso em `supabase/tests/`.
  4. Se a prova confirmou a falha: trocar o `upsert` por `insert`, tratando 23505 como "já estava pendente".
  5. Enviar o alerta só quando a linha nova existir.
  6. Se a prova negou a falha: fechar o item com a evidência.
- **Escopo — NÃO fazer:** não rodar em produção; não corrigir ainda; não criar índice nem migration.
- **Arquivos/objetos esperados:** `supabase/tests/run.sh`; `supabase/functions/evaluate-driver/index.ts`; `supabase/functions/evaluate-driver/fila.ts`; `supabase/functions/evaluate-driver/fila.test.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Saída do teste anexada com o código de erro ou o sucesso
  - [ ] `bash supabase/tests/run.sh` → verde com o caso novo
  - [ ] `deno test --allow-all --no-check supabase/functions/evaluate-driver/fila.test.ts` → verde: conflito não gera segundo alerta
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: avaliar um motorista de teste cria 1 linha PENDING (captura ou log)
  - [ ] Inventário atualizado: OBS-F-02 → resolvido (E016)
- **Evidência a anexar no fechamento:** link da PR e log da esteira · link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR. reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E017 — Preparar a decisão sobre motorista já aprovado que volta à fila

- **Rastreio:** OBS-F-01 (F_fluxos.md, Fluxo 3, elo 3 (detalhe do motorista já aprovado))
- **Onda / ordem:** Onda 1 · depois de E016 · paralelizável com E013, E014, E015, E019
- **Objetivo de negócio:** o gestor consegue decidir um caso que hoje trava.
- **Tipo:** banco (preparação, sem aplicar) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D21 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **OBS-F-01:** Quando um motorista já aprovado é reavaliado (novo pedido ou incidente grave) e cai na fila, aprovar, rejeitar, whitelist e blacklist falham, porque as funções do banco só aceitam motorista em PENDING_APPROVAL. A pendência volta para a lista e, em… [supabase/migrations/20270104000000_aprovacao_motorista_exige_papel.sql:66-75,108-117,165 (exceção P0001…]
- **Escopo — fazer:**
  1. Migration que redefine as três funções de decisão para aceitar também motorista APPROVED: aprovar mantém, rejeitar segue D21.
  2. Continuar recusando WHITELIST, BLACKLIST e BLOCKED.
  3. Escrever o SQL que volta às funções atuais.
- **Escopo — NÃO fazer:** não editar a migration já aplicada; não aplicar em produção.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo); `supabase/tests/run.sh`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `bash supabase/tests/run.sh` → verde com os casos APPROVED + aprovar e APPROVED + rejeitar
  - [ ] PR mergeada na `main` com checks verdes
- **Evidência a anexar no fechamento:** link da PR, aprovação e saída do teste em banco descartável.
- **Rollback:** fechar a PR; nada foi aplicado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E018 — Aplicar a decisão de motorista já aprovado e mostrar erro quando falhar

- **Rastreio:** OBS-F-01 (F_fluxos.md, Fluxo 3, elo 3 (detalhe do motorista já aprovado))
- **Onda / ordem:** Onda 1 · depois de E017 · paralelizável com E014, E015, E019, E021
- **Objetivo de negócio:** aprovar e rejeitar funcionam para todo motorista da fila.
- **Tipo:** banco (DDL/RLS/rotina) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D21 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **OBS-F-01:** Quando um motorista já aprovado é reavaliado (novo pedido ou incidente grave) e cai na fila, aprovar, rejeitar, whitelist e blacklist falham, porque as funções do banco só aceitam motorista em PENDING_APPROVAL. A pendência volta para a lista e, em… [supabase/migrations/20270104000000_aprovacao_motorista_exige_papel.sql:66-75,108-117,165 (exceção P0001…]
- **Escopo — fazer:**
  1. Aplicar a migration aprovada.
  2. Em `useApprovalActions.ts`, mostrar o erro ao aprovar e ao rejeitar.
- **Escopo — NÃO fazer:** não mudar o hook além do tratamento de erro.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo); `src/hooks/useApprovalActions.ts`; `src/hooks/__tests__/useApprovalActions.test.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (consulta; cópia em local privado se houver dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `npx vitest run src/hooks/__tests__/useApprovalActions.test.tsx` → verde com o caso de erro
  - [ ] Motorista de teste APPROVED na fila aceita aprovar e rejeitar
  - [ ] Versão aplicada aparece em `supabase/migrations-ledger.txt`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: OBS-F-01 → resolvido (E018)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois e versão aplicada.
- **Rollback:** aplicar o SQL de volta da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E019 — Não avisar o fornecedor quando o motorista está bloqueado

- **Rastreio:** 842 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 1 · sem dependência direta · paralelizável com E016, E017, E018, E021
- **Objetivo de negócio:** o sistema deixa de anunciar como "a caminho" quem a empresa rejeitou.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D21 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **842:** Rejeitar ou bloquear um motorista não o tira do pedido: ele continua com a carga, e o sistema ainda avisa o fornecedor de que ele está a caminho. As peças para trocar motorista e bloquear na frota já existem, mas não estão ligadas à decisão. [supabase/migrations/20270104000000_aprovacao_motorista_exige_papel.sql (só altera fila e drivers.status)…]
- **Escopo — fazer:**
  1. No webhook, se o motorista vinculado estiver BLOCKED ou BLACKLIST, criar alerta crítico e não disparar o aviso automático ao fornecedor.
  2. Cobrir com teste.
- **Escopo — NÃO fazer:** não trocar nem cancelar nada sozinho.
- **Arquivos/objetos esperados:** `supabase/functions/lalamove-webhook/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste do webhook com motorista bloqueado: 1 alerta crítico e 0 aviso ao fornecedor
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E020 — Oferecer "Trocar motorista" ao rejeitar quem está com pedido

- **Rastreio:** 842 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 1 · depois de E018, E019 · paralelizável com E014, E015, E021, E022
- **Objetivo de negócio:** o gestor resolve a rejeição no mesmo lugar.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D21 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **842:** Rejeitar ou bloquear um motorista não o tira do pedido: ele continua com a carga, e o sistema ainda avisa o fornecedor de que ele está a caminho. As peças para trocar motorista e bloquear na frota já existem, mas não estão ligadas à decisão. [supabase/migrations/20270104000000_aprovacao_motorista_exige_papel.sql (só altera fila e drivers.status)…]
- **Escopo — fazer:**
  1. Na fila de aprovações, ao rejeitar com pedido ativo, mostrar a ação de troca com confirmação, usando `change-driver`.
- **Escopo — NÃO fazer:** não automatizar a troca sem D21 = automático.
- **Arquivos/objetos esperados:** `src/pages/ApprovalsPage.tsx`; `src/hooks/useApprovalActions.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste: rejeitar com pedido ativo mostra a ação; sem pedido, não mostra
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: a ação aparece para um motorista de teste com pedido ativo (captura ou log)
  - [ ] Inventário atualizado: 842 → resolvido (E020)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E021 — Parar de enviar à Lalamove dados internos do pedido

- **Rastreio:** OBS-N-01 (docs/ANALISE_EXAUSTIVA_E_PLANO_INTEGRACAO_2026-11-21.md:445 (B32))
- **Onda / ordem:** Onda 1 · sem dependência direta · paralelizável com E017, E018, E019, E020
- **Objetivo de negócio:** contato do fornecedor e regras internas ficam dentro da empresa.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **OBS-N-01:** A edge repassa à Lalamove o objeto metadata inteiro do formulário: contato do fornecedor, nome e telefone de quem entrega na coleta, componentes de endereço e regras internas de alerta. É dado pessoal compartilhado sem necessidade; a metade "gravar… [supabase/functions/lalamove-api/index.ts:1599 (createOrder recebe o body inteiro) e :822-829…]
- **Escopo — fazer:**
  1. Em montarCorpoDePedido, trocar a cópia integral por lista permitida (só internalOrderId, em texto).
  2. Manter requestMetadata como está para gravar as colunas locais.
  3. Como lalamove_orders.metadata recebe o eco da Lalamove, conferir com grep que ninguém lê dali um campo que deixou de ir.
  4. Ajustar o texto da LGPD.
- **Escopo — NÃO fazer:** não mudar as colunas gravadas no banco local.
- **Arquivos/objetos esperados:** `supabase/functions/lalamove-api/index.ts`; `supabase/functions/lalamove-api/corpoRequisicao.ts`; `supabase/functions/lalamove-api/corpoRequisicao.test.ts`; `docs/LGPD_SISTEMA.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `deno test --allow-all --no-check supabase/functions/lalamove-api/corpoRequisicao.test.ts` → verde: o corpo enviado só tem `internalOrderId` em `metadata`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: OBS-N-01 → resolvido (E021)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E022 — Publicar quem cuida dos dados pessoais e como falar com essa pessoa

- **Rastreio:** 101 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 1 · sem dependência direta · paralelizável com E017, E018, E019, E020
- **Objetivo de negócio:** o titular tem um canal, como a LGPD pede.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D33 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **101:** O inventário de dados pessoais e o processo estão prontos. Falta o encarregado (DPO) com nome e o canal de contato do titular, e não há página pública de privacidade no sistema. [docs/LGPD_SISTEMA.md:9 e :134 mantêm a pendência; grep 'política de privacidade' em src = 0.]
- **Escopo — fazer:**
  1. Com o nome e o canal definidos pelo dono, preencher os dois documentos e publicar o canal onde o titular o encontra (rodapé do site institucional ou página pública de privacidade).
- **Escopo — NÃO fazer:** não publicar telefone ou e-mail pessoal: o repositório é público.
- **Arquivos/objetos esperados:** `docs/LGPD_SISTEMA.md`; `docs/LGPD_MENSAGERIA.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] grep -n 'Nomear o' docs/LGPD_SISTEMA.md -> vazio, e o documento traz nome e canal do encarregado
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 101 → resolvido (E022)
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E023 — Verificar a Onda 1 em produção

- **Rastreio:** 725, 270 (`itens.csv` de 14/12) · OBS-G-04 (anexo G §3 e §4 (efeito da correção do item 855); resíduo dos itens 855 e 856) · OBS-F-01 (F_fluxos.md, Fluxo 3, elo 3 (detalhe do motorista já aprovado)) e os demais IDs da onda
- **Onda / ordem:** Onda 1 · depois de E006–E022 · sequencial
- **Objetivo de negócio:** provar que a tela parou de prometer o que não faz.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** fecha a onda: reúne E006–E022; os IDs acima são os de maior impacto.
- **Escopo — fazer:**
  1. Repetir em produção, com uma conta de cada papel, o último item do checklist de cada etapa da onda.
  2. Reabrir a etapa que falhar.
- **Escopo — NÃO fazer:** não corrigir aqui o que falhar.
- **Arquivos/objetos esperados:** `src/components/layout/Sidebar.tsx`; `src/components/layout/AppLayout.tsx`; `src/routes/route-config.ts`; `src/hooks/useAlertSettings.ts`; `src/hooks/useAlertConfigurations.ts`; `supabase/migrations/20270104000000_aprovacao_motorista_exige_papel.sql`; `supabase/functions/evaluate-driver/index.ts`; `src/hooks/useApprovalActions.ts`; `src/hooks/__tests__/useApprovalActions.test.tsx`
- **Checklist de conclusão:**
  - [ ] Tabela etapa × resultado × prova, com todas as etapas da onda
  - [ ] 0 ocorrências de "salvo com sucesso" sem linha gravada nos casos testados
  - [ ] Resultado registrado no plano + decisão de fluxo: seguir para E024 / fechar item / reabrir a etapa de origem
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).
