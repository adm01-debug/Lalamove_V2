# Onda 2: os números, o histórico e as preferências mostrados são os reais

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E024 — Calcular pontualidade sem transformar "sem dado" em 0%

- **Rastreio:** 841 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 2 · sem dependência direta · paralelizável com E026, E027, E029, E030
- **Objetivo de negócio:** o gestor não vê fracasso onde só falta informação.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **841:** Prazo e atraso agora são gravados, mas painel e relatórios ainda mostram 0% quando não há pedido com prazo. O alerta preditivo chega a exibir um pedaço de código como texto no lugar do percentual. [src/pages/reports/useReportData.ts:127 e :182; src/hooks/useDashboardStats.ts:131…]
- **Escopo — fazer:**
  1. Manter `onTimeRate` como número ou nulo em `useReportData.ts` e `useDashboardStats.ts`.
  2. Na linha por motorista, usar a função `onTimeRate` em vez da conta própria.
  3. Corrigir a linha 217 de `usePredictiveAnalysis.ts`, que exibe código como texto.
- **Escopo — NÃO fazer:** não mudar como o prazo é gravado.
- **Arquivos/objetos esperados:** `src/pages/reports/useReportData.ts`; `src/hooks/useDashboardStats.ts`; `src/hooks/usePredictiveAnalysis.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `npx vitest run src/hooks src/pages/reports` → verde com caso sem pedido com prazo → null
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E025 — Mostrar "sem dados" e traço, em vez de 0% e "null", nas telas e nos PDFs

- **Rastreio:** 841, 573 (`itens.csv` de 14/12) · OBS-R-03 (anexo R, linha QA-269; resíduo do item 573)
- **Onda / ordem:** Onda 2 · depois de E024 · paralelizável com E026, E027, E029, E030
- **Objetivo de negócio:** painel, relatório e PDF contam a mesma história e nada sai com erro visível.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **841:** Prazo e atraso agora são gravados, mas painel e relatórios ainda mostram 0% quando não há pedido com prazo. O alerta preditivo chega a exibir um pedaço de código como texto no lugar do percentual. [src/pages/reports/useReportData.ts:127 e :182; src/hooks/useDashboardStats.ts:131…]
  - **573:** As telas mostram traço para motorista sem nota, mas os PDFs de Analytics e de Relatórios ainda imprimem "⭐null". [src/pages/AnalyticsDashboardPage.tsx:134; src/pages/ReportsPage.tsx:225…]
  - **OBS-R-03:** As telas mostram '—' quando o motorista não tem nota, mas o PDF de Relatórios e o PDF/Excel de Analytics usam o valor cru: sai '⭐null' no PDF e célula vazia no Excel. [src/pages/ReportsPage.tsx:225; src/pages/AnalyticsDashboardPage.tsx:100 e :134 (a tela trata em :470)]
- **Escopo — fazer:**
  1. Exibir "sem dados" quando a pontualidade for nula nos cartões, na aba de motoristas, no destaque do painel e no PDF.
  2. Criar um formatador único de nota: nulo vira "—", número sai com uma casa.
  3. Usá-lo nas telas e nos três pontos de exportação de Relatórios e Analytics.
- **Escopo — NÃO fazer:** não redesenhar os cartões; não mudar a origem da nota.
- **Arquivos/objetos esperados:** `src/pages/reports/ReportStatsCards.tsx`; `src/pages/reports/ReportDriversTab.tsx`; `src/components/dashboard/DashboardHeroSection.tsx`; `src/pages/DashboardRedesigned.tsx`; `src/pages/ReportsPage.tsx`; `src/pages/AnalyticsDashboardPage.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `grep -rn "onTimeRate ?? 0" src` → 0
  - [ ] `npx vitest run src/pages src/components/dashboard` → verde
  - [ ] Teste do formatador: null → "—"; 4.567 → "4,6"
  - [ ] `grep -rn "⭐\${" src/pages` → todas as ocorrências passam pelo formatador
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: período sem pedido com prazo mostra "sem dados" (captura ou log)
  - [ ] Em produção: PDF com motorista sem nota mostra "—" (captura ou log)
  - [ ] Inventário atualizado: 841, 573, OBS-R-03 → resolvido (E025)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E026 — Contar todos os registros em Analytics e atualizar os totais de Pedidos

- **Rastreio:** OBS-R-04 (anexo R, linhas QA-215 (duas ocorrências); resíduo do item 89) · OBS-R-05 (anexo R, linha QA-230; resíduo do item 418)
- **Onda / ordem:** Onda 2 · sem dependência direta · paralelizável com E024, E025, E027, E028
- **Objetivo de negócio:** os totais mostrados são os do banco, na hora em que se clica em Atualizar.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **OBS-R-04:** Os totais de pedidos já vêm do banco, mas aprovações e alertas (total e variação) saem do tamanho da lista baixada, e o gráfico por dia usa a lista de pedidos sem paginação. Acima de 1.000 linhas no período o painel mostra menos do que existe, sem… [src/hooks/useAnalyticsData.ts:73,76-80 (consultas sem count/range), :105-106 (gráfico)…]
  - **OBS-R-05:** Atualizar (e puxar para atualizar no celular) só recarrega a lista. Os cartões de total, andamento, concluídos e cancelados continuam com o valor antigo até o próximo evento de tempo real ou ciclo automático. [src/pages/OrdersPage.tsx:202-205 (handleRefresh invalida só recentOrders)…]
- **Escopo — fazer:**
  1. Trocar os totais de aprovações e alertas (atual e anterior) por select com count exact e head true, como countOrders já faz.
  2. Para o gráfico por dia, paginar com range até o fim ou agregar no banco.
  3. Em handleRefresh, invalidar também qk.orderStats.all() no mesmo Promise.all.
  4. Acrescentar caso no teste da página.
- **Escopo — NÃO fazer:** não mudar o desenho do gráfico; não mudar o ciclo automático.
- **Arquivos/objetos esperados:** `src/hooks/useAnalyticsData.ts`; `src/pages/OrdersPage.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste com lista simulada de 1.200 linhas: total mostrado = 1.200
  - [ ] `grep -n "\.length" src/hooks/useAnalyticsData.ts` → 0 em totais
  - [ ] Teste da página: clicar em Atualizar invalida a lista e os totais
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: total de alertas da tela = `SELECT count(*)` do mesmo período (captura ou log)
  - [ ] Em produção: após Atualizar, a aba de rede mostra a busca dos totais (captura ou log)
  - [ ] Inventário atualizado: OBS-R-04, OBS-R-05 → resolvido (E026)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E027 — Criar no banco a contagem de incidentes por motorista

- **Rastreio:** 28 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 2 · sem dependência direta · paralelizável com E024, E025, E026, E030
- **Objetivo de negócio:** lista e relatório contam todos os incidentes, não só os primeiros 5.000.
- **Tipo:** banco (DDL/RLS/rotina) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **28:** A lista de motoristas e o relatório ainda contam incidentes no navegador, lendo até 5.000 linhas. Acima disso a lista grava erro só no log e o relatório corta sem aviso. [src/services/drivers.ts:75-97; src/services/reportData.ts:4 e :50-61…]
- **Escopo — fazer:**
  1. RPC agregada que devolve `driver_id` e total, com filtro de resolvido e de data, leitura por papel e `search_path` fixo.
  2. Rollback: `DROP FUNCTION`.
- **Escopo — NÃO fazer:** não mexer na RPC `driver_incident_stats` que já existe.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo)
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (consulta; cópia em local privado se houver dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `bash supabase/tests/run.sh` → verde: papel sem leitura recebe erro; gerente recebe totais
  - [ ] `SELECT count(*) FROM pg_proc` com o nome da RPC → 1 em produção
  - [ ] Versão aplicada aparece em `supabase/migrations-ledger.txt`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois e versão aplicada.
- **Rollback:** aplicar o SQL de volta da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E028 — Usar a contagem do banco na lista de motoristas e nos relatórios

- **Rastreio:** 28 (`itens.csv` de 14/12) · OBS-R-07 (anexo R, linha QA-217, ponto (2); resíduo do item 359)
- **Onda / ordem:** Onda 2 · depois de E025, E027 · paralelizável com E026, E029, E030, E031
- **Objetivo de negócio:** o total de motoristas e de incidentes bate com o banco em qualquer período.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **28:** A lista de motoristas e o relatório ainda contam incidentes no navegador, lendo até 5.000 linhas. Acima disso a lista grava erro só no log e o relatório corta sem aviso. [src/services/drivers.ts:75-97; src/services/reportData.ts:4 e :50-61…]
  - **OBS-R-07:** Os pedidos já são paginados, mas o total de motoristas conta a lista baixada sem count, a leitura de incidentes pede 5.000 linhas numa única chamada (o próprio arquivo registra que o serviço devolve no máximo 1.000) e, ao passar de 100 páginas de… [src/services/reportData.ts:6,40-43 (aviso só em log), :46-51 (motoristas sem count), :56-62 (limit 5000)…]
- **Escopo — fazer:**
  1. Trocar as duas leituras de incidentes por a RPC e remover `INCIDENT_SCAN_LIMIT`.
  2. Contar motoristas com `count exact`.
  3. No teto de páginas de pedidos, mostrar erro pedindo período menor, como `fetchPeriodRange.ts` já faz.
- **Escopo — NÃO fazer:** não mudar os filtros da tela.
- **Arquivos/objetos esperados:** `src/services/drivers.ts`; `src/services/reportData.ts`; `src/pages/reports/useReportData.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `grep -rn "INCIDENT_SCAN_LIMIT" src` → 0
  - [ ] `npx vitest run src/services src/pages/reports` → verde
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: totais do relatório = consulta equivalente no banco (captura ou log)
  - [ ] Inventário atualizado: 28, OBS-R-07 → resolvido (E028)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E029 — Criar o lugar certo para guardar o provedor do endereço

- **Rastreio:** 34 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 2 · sem dependência direta · paralelizável com E025, E026, E028, E032
- **Objetivo de negócio:** custo e origem de cada endereço deixam de se misturar com a coordenada da Lalamove.
- **Tipo:** banco (DDL/RLS/rotina) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **34:** Marcado como resolvido, mas o código não mudou: pedido criado pelo formulário ainda grava o provedor do endereço (ex.: mapbox) numa coordenada que veio da Lalamove. O próprio teste exige esse comportamento. [supabase/functions/lalamove-api/coordinates.ts:74 e :86 (preferred ?? "lalamove"); index.ts:1753-1761…]
- **Escopo — fazer:**
  1. Migration aditiva: coluna `address_provider` em `lalamove_stops`, nula por padrão.
  2. Levantar com `git grep geocode_provider` quem lê a coluna atual para custo e registrar na PR.
- **Escopo — NÃO fazer:** não renomear nem apagar `geocode_provider`.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo)
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (consulta; cópia em local privado se houver dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `SELECT column_name FROM information_schema.columns WHERE table_name='lalamove_stops' AND column_name='address_provider'` → 1 linha
  - [ ] Versão aplicada aparece em `supabase/migrations-ledger.txt`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois e versão aplicada.
- **Rollback:** aplicar o SQL de volta da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E030 — Gravar a origem certa da coordenada e o identificador da parada

- **Rastreio:** 34 (`itens.csv` de 14/12) · OBS-R-02 (anexo R, linha QA-242 (M-118), ponto (1); resíduo do item 420)
- **Onda / ordem:** Onda 2 · depois de E029 · paralelizável com E027, E028, E032, E033
- **Objetivo de negócio:** o registro diz de onde a coordenada veio e o comprovante acha a parada certa.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **34:** Marcado como resolvido, mas o código não mudou: pedido criado pelo formulário ainda grava o provedor do endereço (ex.: mapbox) numa coordenada que veio da Lalamove. O próprio teste exige esse comportamento. [supabase/functions/lalamove-api/coordinates.ts:74 e :86 (preferred ?? "lalamove"); index.ts:1753-1761…]
  - **OBS-R-02:** Na criação do pedido o stop_id já é gravado, mas o caminho de busca/sincronização grava o identificador só em place_id. POD/POP que chega sem stopIndex procura por stop_id e não acha a parada desses pedidos. Além disso, um comentário diz que… [supabase/functions/lalamove-api/coordinates.ts:126 (só place_id) e :131-132 (upsert onConflict…]
- **Escopo — fazer:**
  1. Gravar o provedor do autocomplete em `address_provider`.
  2. Deixar `geocode_provider` sempre "lalamove" quando a coordenada vem da cotação.
  3. Inverter o teste que hoje exige o comportamento errado.
  4. Incluir `stop_id` nas linhas montadas em `coordinates.ts`.
  5. Consultar em produção se a chave única `(order_id, stop_index)` existe e corrigir o comentário de `index.ts`; se não existir, parar e pedir aprovação para a migration.
- **Escopo — NÃO fazer:** não recalcular pedidos antigos; não criar a chave sem aprovação.
- **Arquivos/objetos esperados:** `supabase/functions/lalamove-api/coordinates.ts`; `supabase/functions/lalamove-api/index.ts`; `supabase/functions/lalamove-api/coordinates.test.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `deno test --allow-all --no-check supabase/functions/lalamove-api/coordinates.test.ts` → verde
  - [ ] Teste: linha de pedido sincronizado leva `stop_id`
  - [ ] Consulta a `pg_indexes` com o resultado registrado
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 34, OBS-R-02 → resolvido (E030)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E031 — Na sincronização, gravar o status original e só registrar mudança de verdade

- **Rastreio:** OBS-E-13 (Achado no código ao conferir o item 18 (não consta nos documentos lidos)) · OBS-P-01 (docs/auditorias/PENDENCIAS_DOCS_X_REALIDADE_2026-12-05.md:33)
- **Onda / ordem:** Onda 2 · depois de E030 · paralelizável com E028, E032, E033, E034
- **Objetivo de negócio:** a linha do tempo mostra só o que mudou e o pedido ativo é priorizado desde o começo.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **OBS-E-13:** A sincronização de 10 em 10 minutos grava uma linha no histórico do pedido em toda passada, mesmo sem mudança ou com a transição recusada. A linha do tempo pode mostrar repetição ou um status que não foi aplicado. [supabase/functions/lalamove-api/index.ts:1055-1060 (insert sem condição) contra :1015-1020 (transição…]
  - **OBS-P-01:** O status cru da Lalamove só é gravado quando chega um webhook. A criação do pedido e a sincronização não preenchem a coluna, e nenhuma migration preencheu os pedidos já gravados; o worker de geocodificação usa essa coluna para priorizar pedido ativo. [supabase/functions/lalamove-api/index.ts:1622-1627 (insert do pedido grava só status) e :933-945 (sync grava…]
- **Escopo — fazer:**
  1. Inserir no histórico só quando decisao.apply for verdadeiro e o status mudou.
  2. Se for útil guardar a recusa, gravar em log, não na linha do tempo.
  3. Gravar `lalamove_status` no insert do pedido.
  4. Gravar o status cru junto do traduzido em `syncOrderToDatabase`.
- **Escopo — NÃO fazer:** não apagar linhas antigas; não preencher pedidos antigos: os 50 de teste saem na etapa E039.
- **Arquivos/objetos esperados:** `supabase/functions/lalamove-api/index.ts`; `supabase/functions/lalamove-api/order-not-persisted.test.ts`; `supabase/functions/lalamove-api/sync-conclusao.test.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste: sincronizar duas vezes sem mudança grava 0 linhas; transição recusada grava 0
  - [ ] `SELECT count(*)` do histórico de um pedido parado não cresce após 2 ciclos de 10 min
  - [ ] Testes `order-not-persisted.test.ts` e `sync-conclusao.test.ts` → verdes com a coluna preenchida
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: OBS-E-13, OBS-P-01 → resolvido (E031)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E032 — Impedir que evento repetido ou sem mudança vire status no histórico

- **Rastreio:** OBS-R-01 (anexo R, linha QA-130/PR-538, resíduo (b); resíduo do item 70) · OBS-P-02 (docs/auditorias/PENDENCIAS_DOCS_X_REALIDADE_2026-12-05.md:272)
- **Onda / ordem:** Onda 2 · depois de E019 · paralelizável com E030, E031, E033, E034
- **Objetivo de negócio:** pedido concluído não volta a aparecer como coletado.
- **Tipo:** edge function + teste automatizado · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **OBS-R-01:** O evento POP_STATUS_CHANGED sempre insere uma linha 'PICKED_UP' no histórico, sem olhar o status atual do pedido. POP repetido ou atrasado (pedido já concluído) gera transição falsa na linha do tempo. [supabase/functions/lalamove-webhook/index.ts:1063-1068 (insert com status fixo 'PICKED_UP')…]
  - **OBS-P-02:** O código já grava o status real do pedido em ORDER_REPLACED, ORDER_EDITED e ORDER_AMOUNT_CHANGED, mas nenhum teste trava isso; o próprio documento registrou "Falta só teste de não-regressão". [supabase/functions/lalamove-webhook/index.ts:1160-1163, :1225-1228 e :1301-1304 usam statusAtualDoPedido…]
- **Escopo — fazer:**
  1. No case POP_STATUS_CHANGED, só gravar histórico de status se o pedido ainda não passou da coleta e se não existir linha igual (order_id + change_reason + stopId).
  2. Nos demais casos manter apenas a prova em lalamove_stop_proofs.
  3. Criar teste com POP duplicado e POP depois de COMPLETED.
  4. Extrair para função testável a montagem da linha de histórico desses eventos (ou usar um cliente falso como em orderStatusUpdate.test.ts) e cobrir os três eventos com pedido em PICKED_UP, mais o caso de pedido inexistente, que não grava nada.
- **Escopo — NÃO fazer:** não mudar a gravação da prova em `lalamove_stop_proofs`; não mudar comportamento.
- **Arquivos/objetos esperados:** `supabase/functions/lalamove-webhook/index.ts`; `supabase/functions/lalamove-webhook/orderStatusUpdate.ts`; `supabase/functions/lalamove-webhook/orderStatusUpdate.test.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste com comprovante duplicado → 1 linha; com pedido COMPLETED → 0 linha nova
  - [ ] `deno test --allow-all --no-check supabase/functions/lalamove-webhook/orderStatusUpdate.test.ts` → verde com ORDER_REPLACED, ORDER_EDITED e ORDER_AMOUNT_CHANGED em PICKED_UP
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: OBS-R-01, OBS-P-02 → resolvido (E032)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real · link da PR e log da esteira.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior. reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).
