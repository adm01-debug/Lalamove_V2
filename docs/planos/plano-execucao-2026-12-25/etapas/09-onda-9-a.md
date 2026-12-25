# Onda 9: medir o uso das telas e fazer só o que o dono aprovar de novo

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E165 — Criar no banco a medição de uso das telas, sem dado digitado

- **Rastreio:** 303, 512 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 9 · depois de E001 · paralelizável com E172, E173, E174, E175
- **Objetivo de negócio:** dá para saber que tela ajuda e que tela atrapalha.
- **Tipo:** banco (DDL/RLS/rotina) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D26 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **303:** A tabela de eventos de navegação não existe na main; sem ela não há medição de uso das telas. Há implementação pronta nas PRs #1745 e #1690. [grep ui_navigation_events em supabase/migrations e src = 0 no HEAD.]
  - **512:** A main não tem telemetria de navegação. Na PR 1745 a rota já é limpa antes de sair do navegador (id vira ':id', busca é descartada), mas o banco aceita o que vier, sem conferir. [HEAD sem src/services/navigationTelemetry.ts; branch origin/copilot/resgate-1690-nav-v2-251225 (commit…]
- **Escopo — fazer:**
  1. Partir da PR #1745: conferir se as migrations dela já foram aplicadas e trazê-las para o ledger.
  2. Recusar no banco caminho com identificador de pedido ou telefone.
  3. Definir a retenção.
  4. Fechar a #1690 com a prova.
- **Escopo — NÃO fazer:** não escrever na branch da PR sem combinar com quem a abriu.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo)
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (consulta; cópia em local privado se houver dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `SELECT to_regclass('public.ui_navigation_events')` → não nulo
  - [ ] Inserir caminho com UUID → recusado ou gravado como `:id`
  - [ ] Usuário comum lê 0 linhas
  - [ ] Versão aplicada aparece em `supabase/migrations-ledger.txt`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 303, 512 → resolvido (E165)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois e versão aplicada.
- **Rollback:** aplicar o SQL de volta da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E166 — Registrar trocas de tela, voltas e becos sem saída de verdade

- **Rastreio:** 661, 662, 664 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 9 · depois de E165 · paralelizável com E172, E173, E174, E175
- **Objetivo de negócio:** a medição conta o que aconteceu, não zeros.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D26 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **661:** Na main nada registra a troca de telas. O serviço está pronto na PR 1745; o envio ao fechar a aba não usa sendBeacon nem keepalive, apesar do comentário dizer que sim, então o último lote pode se perder. [HEAD: grep trackNavigation src = 0. branch origin/copilot/resgate-1690-nav-v2-251225 (commit 842f2715…]
  - **662:** Na main não há eventos de navegação. Na PR 1745, 'voltar do navegador' e 'beco sem saída' nunca seriam gravados, porque o detector foi escrito e testado, mas nenhuma tela o liga. Troca por atalho, busca, trilha e botão flutuante também não é… [branch origin/copilot/resgate-1690-nav-v2-251225 (commit 842f2715…]
  - **664:** A lista de telas sem saída está no painel da PR 1745, mas nunca teria linha, pela falha do item 662. [branch origin/copilot/resgate-1690-nav-v2-251225 (commit 842f2715…]
- **Escopo — fazer:**
  1. Enviar o último lote ao fechar a aba com `keepalive`.
  2. Instalar o detector do Voltar do navegador dentro do hook usado pelo layout.
  3. Marcar a origem em busca, atalhos, trilha e botão flutuante.
- **Escopo — NÃO fazer:** não registrar texto digitado.
- **Arquivos/objetos esperados:** `src/services/navigationTelemetry.ts` (na PR #1745); `src/hooks/useRegistroDeNavegacao.ts` (na PR #1745); `src/hooks/useCommandPaletteSearch.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste que monta só o hook emite `browser_back` e `dead_end`
  - [ ] `SELECT count(*)` da última hora → maior que 0 depois de navegar
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: usar o Voltar do navegador gera 1 linha (captura ou log)
  - [ ] Inventário atualizado: 661, 662, 664 → resolvido (E166)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E167 — Medir tempo das tarefas, funil do pedido e cliques de frustração

- **Rastreio:** 665, 666, 667, 670 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 9 · depois de E166 · paralelizável com E172, E173, E174, E175
- **Objetivo de negócio:** fica claro onde o operador perde tempo.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D26 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **665:** O tempo das 4 tarefas-chave está na PR 1745, mas 'aprovar motorista' mede só a resposta do servidor, não o trabalho da pessoa, e a tela de aprovações não é medida. [branch origin/copilot/resgate-1690-nav-v2-251225 (commit 842f2715…]
  - **666:** O funil do novo pedido por passo só existe na PR 1745. [HEAD: grep wizard_step src = 0. branch origin/copilot/resgate-1690-nav-v2-251225 (commit 842f2715…]
  - **667:** Cliques repetidos de frustração estão na PR 1745, mas quase sem utilidade: nenhum botão tem identificação, então cliques rápidos em botões diferentes contam como um só. Cliques em coisa que não responde não são medidos. [branch origin/copilot/resgate-1690-nav-v2-251225 (commit 842f2715…]
  - **670:** O mapa de calor de cliques só existe na PR 1745. Ele deveria ignorar cliques no mapa, mas nenhum mapa foi marcado para isso, então arrastar o mapa polui o resultado. [HEAD: grep click_grid src = 0. branch origin/copilot/resgate-1690-nav-v2-251225 (commit 842f2715…]
- **Escopo — fazer:**
  1. Iniciar a tarefa quando a tela mostra o que fazer e concluir na confirmação, também em Aprovações.
  2. Retomar rascunho não conta como novo início.
  3. Comparar o próprio elemento nos cliques repetidos e identificar os controles principais.
  4. Marcar os mapas para não poluir o mapa de cliques.
- **Escopo — NÃO fazer:** manter a amostra de 5% do mapa de cliques.
- **Arquivos/objetos esperados:** `src/hooks/useApprovalActions.ts`; `src/components/orders/NewOrderDialog.tsx`; `src/components/map/LiveMap.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste: abrir a fila, esperar 5 s e aprovar → duração de 5000 ms ou mais
  - [ ] Teste: 3 cliques em 3 botões → 0 frustração; 3 no mesmo → 1
  - [ ] Teste: clique no mapa → 0 registro
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: abandonar um pedido na etapa 2 aumenta o funil em 1 (captura ou log)
  - [ ] Inventário atualizado: 665, 666, 667, 670 → resolvido (E167)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E168 — Publicar o painel de navegação com os testes A/B desligados

- **Rastreio:** 663, 669, 683, 330, 672, 673 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 9 · depois de E167 · paralelizável com E172, E173, E174, E175
- **Objetivo de negócio:** o dono vê os números, e nenhum operador perde botão por sorteio.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D26 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **663:** O painel com 'Voltar do app' e 'Voltar do navegador' está pronto na PR 1745, mas a segunda coluna ficaria sempre em zero pela falha do item 662. [HEAD: AdminTelemetriaPage.tsx sem aba de navegação. branch origin/copilot/resgate-1690-nav-v2-251225 (commit…]
  - **669:** A aba 'Navegação' em /telemetria está pronta na PR 1745, com visão geral, funil, alcance, mapa de cliques, experimentos, regressões e tempo por tarefa; não está na main. [HEAD: grep -c TabsTrigger src/pages/AdminTelemetriaPage.tsx = 0…]
  - **683:** A chave liga/desliga da navegação nova só existe na PR 1745. Ela cobre só a animação e a barra de progresso; não separa usuários, então não serve para liberar por etapas. [HEAD: grep nav-v2 src = 0. branch origin/copilot/resgate-1690-nav-v2-251225 (commit 842f2715…]
  - **330:** A estrutura de teste A/B não está na main. Ela está pronta na PR 1745, mas nasce ligada: ao mergear, os dois experimentos começam para todos os usuários logados, sem o ok do dono. [grep useExperiment src = 0 no HEAD; branch origin/copilot/resgate-1690-nav-v2-251225 (commit 842f2715…]
  - **672:** O teste do texto do botão Voltar está pronto na PR 1745 e começaria sozinho no merge, inclusive com o botão mais largo no cabeçalho do celular para metade dos usuários. [branch origin/copilot/resgate-1690-nav-v2-251225 (commit 842f2715…]
  - **673:** A comparação com e sem botão flutuante está pronta na PR 1745 e, no merge, tiraria o botão de cerca de metade dos operadores no celular sem aviso. [branch origin/copilot/resgate-1690-nav-v2-251225 (commit 842f2715…]
- **Escopo — fazer:**
  1. Trocar o padrão de `nav-ab` para desligado e criar a linha desligada no banco.
  2. Publicar a aba Navegação para administrador.
  3. Manter `nav-v2` como botão de emergência.
- **Escopo — NÃO fazer:** não ligar experimento.
- **Arquivos/objetos esperados:** `src/pages/AdminTelemetriaPage.tsx`; `src/components/layout/MobileBottomNav.tsx`; `src/components/ui/back-button.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste: sem linha `nav-ab`, nenhum usuário recebe variante
  - [ ] Gerente em `/telemetria` → sem permissão
  - [ ] Desligar `nav-v2` no banco tira a animação sem novo deploy
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: botão flutuante aparece para todos os operadores no celular (captura ou log)
  - [ ] Inventário atualizado: 663, 669, 683, 330, 672, 673 → resolvido (E168)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E169 — Criar o relatório mensal e o alerta de piora de navegação

- **Rastreio:** 668, 674 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 9 · depois de E168 · paralelizável com E172, E173, E174, E175
- **Objetivo de negócio:** piora de uso é vista no mês, não no ano.
- **Tipo:** banco (DDL/RLS/rotina) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D26 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **668:** Sem a tabela de eventos de navegação não há de onde calcular quantos cliques o time gasta até chegar às telas. [grep ui_navigation_events em supabase/migrations = 0 no HEAD.]
  - **674:** Não há alerta de piora de navegação; depende da medição, que ainda não existe na main. A PR #1745 traz uma versão pronta. [Nenhum alert_type de navegação em supabase/migrations; grep ui_navigation_events = 0…]
- **Escopo — fazer:**
  1. Depois de 30 dias de dados, criar a consulta de cliques até chegar às telas.
  2. Criar o tipo de alerta em migration própria e ligar a rotina com no máximo 1 aviso por dia.
- **Escopo — NÃO fazer:** não ligar o alerta antes de 30 dias de base.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo)
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (consulta; cópia em local privado se houver dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Consulta devolve profundidade média por tela no último mês
  - [ ] Dado simulado de piora → 1 alerta
  - [ ] Versão aplicada aparece em `supabase/migrations-ledger.txt`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 668, 674 → resolvido (E169)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois e versão aplicada.
- **Rollback:** aplicar o SQL de volta da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E170 — Fazer a primeira revisão mensal e fechar o plano de navegação

- **Rastreio:** 675, 686, 685 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 9 · depois de E094, E169 · paralelizável com E171, E172, E173, E174
- **Objetivo de negócio:** o plano de 200 etapas de navegação termina com números, não com "0/200".
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D26 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **675:** A rotina mensal nunca aconteceu e o plano de navegação ainda diz '0/200', quando o inventário já mostra 161 das 192 etapas rastreadas como resolvidas. [docs/planos/PLANO_UX_NAVEGACAO_200_ETAPAS.md:1732 ('0/200' de 22/11); itens.csv: 192 etapas UX listadas…]
  - **686:** O plano de navegação não tem fechamento nem comparação de antes e depois; e não haverá 'antes', porque a medição não existia. [docs/planos/PLANO_UX_NAVEGACAO_200_ETAPAS.md:1728-1732; nenhuma medição de navegação na main.]
  - **685:** A liberação para todos já aconteceu na prática, e cabeçalho e menus já têm quadro fixo. Faltam os quadros das telas internas e remover a chave nav-v2 quando ela não for mais necessária. [e2e/visual-navegacao.e2e.ts-snapshots com 12 quadros (item 679 resolvido)…]
- **Escopo — fazer:**
  1. Recontar as 200 etapas pelo inventário e escrever o estado com data.
  2. Registrar os seis indicadores como linha de base, dizendo que não há medida anterior.
  3. Retirar `nav-v2` em PR própria se ela já não for usada.
- **Escopo — NÃO fazer:** não inventar comparação de antes e depois.
- **Arquivos/objetos esperados:** `docs/planos/PLANO_UX_NAVEGACAO_200_ETAPAS.md`; `docs/planos/README.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Concluídas + abertas = 200 no plano
  - [ ] Tabela dos 6 indicadores com período
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 675, 686, 685 → resolvido (E170)
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).
