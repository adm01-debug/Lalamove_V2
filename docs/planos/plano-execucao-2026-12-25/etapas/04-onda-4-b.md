# Onda 4: o que foi construído e não ligado passa a funcionar ou sai, e as telas ficam mais simples

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E071 — Retirar do repositório os fluxos e o gerador aposentados

- **Rastreio:** 401, 882, 881 (`itens.csv` de 14/12) · OBS-I-02 (anexo I §1 (defeito 4, instruções pós-importação); sem item no CSV)
- **Onda / ordem:** Onda 4 · depois de E070 · paralelizável com E068, E069, E072, E073
- **Objetivo de negócio:** ninguém reimporta um fluxo quebrado.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D19 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **401:** No repositório os fluxos já são chamadas finas à lalamove-api e a chave da Lalamove saiu. Mas o gerador deixou dois nós usando variáveis que não existem: F02 para com erro antes de criar o pedido e F01 não guarda os telefones. [n8n/workflows/f02-pedido.json nó LER-COTACAO e f01-cotacao.json nó GUARDAR-REF usam SUPABASE e HEADERS sem…]
  - **882:** A resposta do F01 agora traz o número da cotação e o F03 chama o F04 pelo n8n, sem endereço fixo. Sobra um erro de configuração: os webhooks usam modo de resposta 'lastNode' junto com nó de resposta, combinação que contradiz o 'responde na hora' e… [f01-cotacao.json nó RESPOND com quotationId; f03-rastreamento.json nó ACIONAR-F04 é executeWorkflow…]
  - **881:** detalhe reservado (regra 12).
  - **OBS-I-02:** O passo 2 cita 20270110007000_lalamove_cotacao_ref.sql, que não existe: a tabela veio em 20261222121500 e a versão citada é outra migration (limpeza de passkey). O texto também diz que o F00 é execução manual e que o F03 responde na hora, mas os… [n8n/README.md:62 e descrição de F00/F03 × supabase/migrations/20261222121500_lalamove_cotacao_ref.sql…]
- **Escopo — fazer:**
  1. Mover `n8n/workflows/` e `scripts/n8n/gerar-workflows.py` para fora do código ativo, com nota de aposentadoria.
  2. Reescrever `n8n/README.md` dizendo que o sistema recebe os eventos direto.
  3. Se D19 = manter: parar e corrigir antes os itens 401, 882 e 879.
- **Escopo — NÃO fazer:** não mexer na edge `lalamove-webhook`.
- **Arquivos/objetos esperados:** `n8n/README.md`; `n8n/workflows/bundle-import.json`; `scripts/n8n/gerar-workflows.py`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `ls n8n/workflows/*.json` → vazio ou pasta ausente
  - [ ] `grep -n "20270110007000" n8n/README.md` → 0
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 401, 882, 881, OBS-I-02 → resolvido (E071)
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E072 — Oferecer "Tentar de novo" nas falhas de Webhooks e de pedidos

- **Rastreio:** 132 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 4 · depois de E011, E026 · paralelizável com E070, E071, E073, E074
- **Objetivo de negócio:** uma falha de rede não obriga a recarregar a tela.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **132:** O aviso com "Tentar de novo" só existe nos alertas. Pedidos, fila de jobs, webhooks e demais telas ainda mostram erro sem ação. [toastErroComRetry usado só em src/hooks/useAlertSettings.ts, useActiveAlerts.ts e useAlertConfigurations.ts…]
- **Escopo — fazer:**
  1. Aplicar toastErroComRetry nas falhas em que repetir é seguro: webhooks, reenvio de aviso, busca de corrida, exportação.
  2. Não aplicar em criação ou cancelamento de pedido, nem em erro de validação.
- **Escopo — NÃO fazer:** não aplicar em criar ou cancelar pedido nem em erro de validação.
- **Arquivos/objetos esperados:** `src/lib/toastErroComRetry.ts`; `src/pages/WebhooksPage.tsx`; `src/hooks/useWebhookEvents.ts`; `src/components/orders/OrderGeoEvents.tsx`; `src/components/orders/FetchOrderDialog.tsx`; `src/pages/OrdersPage.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste: falha de rede em Webhooks mostra "Tentar de novo" e repete a chamada
  - [ ] `grep -rln toastErroComRetry src | wc -l` → 7 ou mais
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: falha simulada em Webhooks oferece a ação (captura ou log)
  - [ ] Inventário atualizado: 132 → resolvido (E072)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E073 — Levar as ações principais de cinco telas para o cabeçalho

- **Rastreio:** 633 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 4 · depois de E025, E028 · paralelizável com E070, E071, E072, E074
- **Objetivo de negócio:** o botão principal fica sempre no mesmo lugar em todas as telas de operação.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **633:** O espaço para botões no cabeçalho foi criado, mas só a tela de Pedidos usa. As demais continuam posicionando ações por conta própria. [grep useHeaderActions( em src: só src/pages/OrdersPage.tsx; contexto em…]
- **Escopo — fazer:**
  1. Migrar a ação principal das duas telas para `useHeaderActions` e retirar o botão repetido do corpo.
  2. Repetir o padrão nas três telas.
- **Escopo — NÃO fazer:** não mudar o que a ação faz.
- **Arquivos/objetos esperados:** `src/pages/DriversPage.tsx`; `src/pages/IncidentsPage.tsx`; `src/pages/ReportsPage.tsx`; `src/pages/AlertConfigurationsPage.tsx`; `src/pages/ContactsPage.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `grep -l "useHeaderActions(" src/pages/DriversPage.tsx src/pages/IncidentsPage.tsx` → 2 arquivos
  - [ ] `grep -rl "useHeaderActions(" src/pages | wc -l` → 6 ou mais
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: as duas telas mostram a ação no cabeçalho (captura ou log)
  - [ ] Em produção: as três telas mostram a ação no cabeçalho (captura ou log)
  - [ ] Inventário atualizado: 633 → resolvido (E073)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E074 — Dividir a tela de Aprovações, a maior do sistema

- **Rastreio:** 108 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 4 · depois de E020 · paralelizável com E071, E072, E073, E076
- **Objetivo de negócio:** conserto nessa tela fica mais rápido e com menos risco.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **108:** As páginas voltaram a crescer: 5 telas passam de 500 linhas e a maior tem 736. [wc -l: src/pages/ApprovalsPage.tsx 736, JobQueuePage.tsx 564, alert-configurations/AlertConfigCard.tsx 533…]
- **Escopo — fazer:**
  1. Extrair blocos visuais e o controlador para arquivos próprios, sem mudar comportamento.
- **Escopo — NÃO fazer:** nenhuma mudança visual ou de regra.
- **Arquivos/objetos esperados:** `src/pages/ApprovalsPage.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `wc -l < src/pages/ApprovalsPage.tsx` → até 500
  - [ ] `npx vitest run src/pages src/hooks` → verde sem alterar os testes
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: aprovar um motorista de teste funciona igual (captura ou log)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E075 — Dividir as outras quatro telas acima de 500 linhas e travar o tamanho

- **Rastreio:** 108 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 4 · depois de E072–E074 · paralelizável com E069, E070, E071, E076
- **Objetivo de negócio:** as telas não voltam a crescer sem ninguém ver.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **108:** As páginas voltaram a crescer: 5 telas passam de 500 linhas e a maior tem 736. [wc -l: src/pages/ApprovalsPage.tsx 736, JobQueuePage.tsx 564, alert-configurations/AlertConfigCard.tsx 533…]
- **Escopo — fazer:**
  1. Extrair partes de Fila de trabalhos, cartão de alerta, Pedidos e Perfil.
  2. Acrescentar ao teste de estrutura do front um teto de 500 linhas por página.
- **Escopo — NÃO fazer:** nenhuma mudança visual ou de regra.
- **Arquivos/objetos esperados:** `src/pages/JobQueuePage.tsx`; `src/pages/alert-configurations/AlertConfigCard.tsx`; `src/pages/OrdersPage.tsx`; `src/pages/ProfilePage.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `wc -l` dos quatro arquivos → até 500 cada
  - [ ] Teste do teto falha com um arquivo de 501 linhas
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: as quatro telas abrem sem erro no console (captura ou log)
  - [ ] Inventário atualizado: 108 → resolvido (E075)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E076 — Juntar num cartão a saúde da conexão com a Lalamove

- **Rastreio:** OBS-N-07 (docs/ANALISE_EXAUSTIVA_E_PLANO_INTEGRACAO_2026-11-21.md:523, :553 e :394)
- **Onda / ordem:** Onda 4 · depois de E055, E072 · paralelizável com E071, E073, E074, E075
- **Objetivo de negócio:** um olhar responde se a Lalamove está funcionando.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **OBS-N-07:** A saúde da integração está espalhada em cinco telas. Nenhuma mostra junto o último webhook recebido, a idade da sessão do portal, o saldo e a quota; a lista de webhooks também não mostra o identificador do evento nem o tempo até processar. [src/hooks/useSystemHealthExpanded.ts:22-55 (só banco, filas e APIs externas; sem webhook, sessão ou saldo)…]
- **Escopo — fazer:**
  1. Cartão "Conexão Lalamove" em /system-health reaproveitando os hooks existentes: último webhook válido, idade da sessão, saldo e quota, com link para cada tela.
  2. Em /webhooks, mostrar o identificador do evento e a diferença entre recebido e processado. Não criar rota nem tabela nova.
- **Escopo — NÃO fazer:** não criar rota nem tabela.
- **Arquivos/objetos esperados:** `src/pages/SystemHealthPage.tsx`; `src/hooks/useSystemHealthExpanded.ts`; `src/pages/WebhooksPage.tsx`; `src/hooks/useWebhookEvents.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste do cartão com os quatro dados e com cada um ausente
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: `/system-health` mostra último evento, idade da sessão, saldo e cota (captura ou log)
  - [ ] Inventário atualizado: OBS-N-07 → resolvido (E076)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E077 — Verificar a Onda 4 em produção

- **Rastreio:** 368, 881, 633 (`itens.csv` de 14/12) · OBS-A-01 (A_frontend.md §5.1 e §5.4; scan-orfaos.md; orfaos-arquivos.csv…) e os demais IDs da onda
- **Onda / ordem:** Onda 4 · depois de E063–E076 · sequencial
- **Objetivo de negócio:** provar que a limpeza não quebrou nada e que a simplificação chegou.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** fecha a onda: reúne E063–E076; os IDs acima são os de maior impacto.
- **Escopo — fazer:**
  1. Abrir todas as rotas de `inventario/estado/rotas.json` com conta de administrador e contar erros no console.
  2. Repetir o último item do checklist de cada etapa da onda.
- **Escopo — NÃO fazer:** não corrigir aqui o que falhar.
- **Arquivos/objetos esperados:** `src/components/ui/fab-variants.tsx`; `src/components/ui/floating-action-button.tsx`; `src/components/ui/__tests__/fab-variants.test.tsx`; `src/components/ui/data-refresh-indicator.tsx`; `src/components/ui/dataRefreshIndicator/LiveIndicator.tsx`; `src/components/ui/dataRefreshIndicator/SyncStatusBadge.tsx`; `src/components/ErrorBoundary.tsx`; `src/components/pwa/OfflineIndicator.tsx`; `src/components/ui/hover-preview.tsx`
- **Checklist de conclusão:**
  - [ ] 0 rota com erro no console
  - [ ] Tabela etapa × resultado × prova
  - [ ] Resultado registrado no plano + decisão de fluxo: seguir para E078 / fechar item / reabrir a etapa de origem
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).
