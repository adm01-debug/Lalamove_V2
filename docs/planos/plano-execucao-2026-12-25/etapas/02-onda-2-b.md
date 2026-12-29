# Onda 2: os números, o histórico e as preferências mostrados são os reais

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E033 — Corrigir a regra de risco que lê vazio como zero e 0% como 100%

- **Rastreio:** OBS-J-04 (anexo J §4 (exemplo da nota externa); resíduo dos itens 888 e 848)
- **Onda / ordem:** Onda 2 · depois de E016 · paralelizável com E031, E032, E034, E035
- **Objetivo de negócio:** o pior motorista não escapa da regra e quem não tem nota não é punido.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **OBS-J-04:** Motorista sem nota ou taxa externa casa com regras do tipo 'nota externa menor que 3', porque o vazio vira 0. No sentido oposto, taxa de sucesso 0 vira 100 e o pior motorista escapa da regra. A tela avisa que os campos externos não têm dado, mas a… [supabase/functions/evaluate-driver/condicao.ts:87-95 (?? 0) e case 'success_rate' (|| 100, :62-64)…]
- **Escopo — fazer:**
  1. Nos três campos externos, devolver false quando o valor for nulo, como já se faz em completion_rate.
  2. Em success_rate, distinguir nulo de zero.
  3. Cobrir com teste de mesa na pasta da edge.
- **Escopo — NÃO fazer:** não criar regra nova.
- **Arquivos/objetos esperados:** `supabase/functions/evaluate-driver/condicao.ts`; `src/pages/__tests__/riskRuleFields.test.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste de mesa: nota externa nula não casa com "menor que 3"; sucesso 0 casa com "menor que 50"
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: OBS-J-04 → resolvido (E033)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E034 — Respeitar a chave que desliga a avaliação automática

- **Rastreio:** OBS-E-08 (docs/pendencias/P-16-hooks-orfaos-triagem.md, "Adiado por decisao de produto")
- **Onda / ordem:** Onda 2 · sem dependência direta · paralelizável com E032, E033, E035, E036
- **Objetivo de negócio:** abrir um pedido não dispara avaliação que a empresa desligou.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D21 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **OBS-E-08:** A avaliação automática de motorista foi registrada como desligada por decisão de produto, e o webhook respeita isso. Mas abrir um pedido com motorista dispara a avaliação pela tela, sem olhar a chave. [src/components/orders/orderDetail/useDriverEvaluation.ts:61-68; grep driver_auto_evaluation em src = 0…]
- **Escopo — fazer:**
  1. Ler driver_auto_evaluation com useFeatureFlag e só avaliar sozinho quando ligada; o botão manual continua.
  2. Atualizar P-16, que diz que o hook não é usado.
- **Escopo — NÃO fazer:** não remover o botão manual.
- **Arquivos/objetos esperados:** `src/components/orders/orderDetail/useDriverEvaluation.ts`; `src/hooks/useFeatureFlags.ts`; `docs/pendencias/P-16-hooks-orfaos-triagem.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste: chave desligada e pedido com motorista → 0 chamada a `evaluate-driver`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: abrir um pedido com a chave desligada não gera chamada (captura ou log)
  - [ ] Inventário atualizado: OBS-E-08 → resolvido (E034)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E035 — Fazer idioma e acessibilidade valerem em qualquer computador

- **Rastreio:** 590 (`itens.csv` de 14/12) · OBS-E-07 (docs/auditorias/orfaos-2026-12-17/README.md seção 4 (A8) e…)
- **Onda / ordem:** Onda 2 · sem dependência direta · paralelizável com E033, E034, E036, E037
- **Objetivo de negócio:** a escolha do usuário não é desfeita no próximo login.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **590:** A tabela está em produção e o tema sobe para o servidor. Idioma e acessibilidade só são salvos no navegador; como o servidor guarda uma cópia antiga, ela pode sobrescrever a escolha nova no próximo login. Densidade do mapa também é só local. [Migration 20261219090000 no ledger (271) e 1 linha em user_preferences (banco.json)…]
  - **OBS-E-07:** O hook de preferências offline segue sem uso e bloqueado: ligá-lo criaria uma sexta cópia das preferências. O fechamento o marcou como fechado por outra correção. [src/hooks/useOfflineStorage.ts:233 (useOfflineSettings sem chamador em src)]
- **Escopo — fazer:**
  1. Chamar `salvar` nos pontos que hoje só gravam no navegador: idioma e acessibilidade.
  2. Incluir a densidade do mapa no mesmo objeto.
  3. Apagar `useOfflineSettings`, que ficaria como sexta cópia das preferências.
- **Escopo — NÃO fazer:** não criar coluna: o JSON já é aberto.
- **Arquivos/objetos esperados:** `src/hooks/useUserPreferences.ts`; `src/pages/UserPreferencesPage.tsx`; `src/components/ui/language-selector.tsx`; `src/hooks/useMapSettings.ts`; `src/hooks/useOfflineStorage.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `npx vitest run src/lib/userPreferences.test.ts` → verde: servidor "en", troca para "pt-BR", recarrega e continua "pt-BR"
  - [ ] `grep -rn "useOfflineSettings" src` → 0
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: trocar o idioma e entrar em outro navegador mantém a escolha (captura ou log)
  - [ ] Inventário atualizado: 590, OBS-E-07 → resolvido (E035)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E036 — Perguntar antes de sair também pela busca, pela trilha e pelo sino

- **Rastreio:** 278 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 2 · depois de E012 · paralelizável com E034, E035, E037, E038
- **Objetivo de negócio:** ninguém perde o que digitou ao clicar no lugar errado.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **278:** Menu, botão flutuante e atalhos já perguntam antes de sair com dados não salvos. Busca rápida, trilha de navegação e sino ainda trocam de tela direto e perdem as alterações. [src/components/layout/saida-protegida.tsx:38-45; sem sairPara em src/hooks/useCommandPaletteSearch.ts:139…]
- **Escopo — fazer:**
  1. Trocar navigate e o clique simples dos Links por sairPara nesses pontos, mantendo Ctrl/Cmd+clique nativo.
  2. Conferir se o BackButton também passa pela guarda e, se não, incluir.
- **Escopo — NÃO fazer:** manter Ctrl/Cmd + clique abrindo nova aba.
- **Arquivos/objetos esperados:** `src/hooks/useCommandPaletteSearch.ts`; `src/components/ui/smart-breadcrumbs.tsx`; `src/components/layout/HeaderNotifications.tsx`; `src/components/ui/back-button.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste: com alteração pendente, os três caminhos abrem a confirmação
  - [ ] `grep -n "navigate(" src/hooks/useCommandPaletteSearch.ts` → 0 fora de `sairPara`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: com um formulário alterado, clicar na trilha pede confirmação (captura ou log)
  - [ ] Inventário atualizado: 278 → resolvido (E036)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E037 — Fazer o Voltar recuar uma etapa dentro do novo pedido

- **Rastreio:** 469 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 2 · depois de E015 · paralelizável com E035, E036, E038, E039
- **Objetivo de negócio:** o operador não perde o pedido ao usar o Voltar.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **469:** Marcado como resolvido, mas o novo pedido não está registrado na pilha que o Voltar consulta. Com o diálogo aberto, Alt+seta ou o Voltar do navegador troca a tela por baixo em vez de voltar uma etapa. [grep useOverlayRegistrado: nenhum uso em src/components/orders…]
- **Escopo — fazer:**
  1. Registrar o NewOrderDialog em useOverlayRegistrado: nas etapas 2 a 4 o Voltar recua uma etapa; na primeira passa pela confirmação de descarte.
  2. Subir a etapa para o controlador se for preciso.
- **Escopo — NÃO fazer:** não mudar as etapas do formulário.
- **Arquivos/objetos esperados:** `src/components/orders/NewOrderDialog.tsx`; `src/components/orders/newOrder/NewOrderFormView.tsx`; `src/hooks/navegacao.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste: na etapa 3, Voltar vai para a 2; na 1, abre a confirmação de descarte
  - [ ] `grep -rn "useOverlayRegistrado" src/components/orders` → 1 ou mais
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: o Voltar do navegador recua uma etapa com o diálogo aberto (captura ou log)
  - [ ] Inventário atualizado: 469 → resolvido (E037)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E038 — Preparar a retirada dos pedidos e motoristas de teste

- **Rastreio:** 316 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 2 · depois de E002 · paralelizável com E034, E035, E036, E037
- **Objetivo de negócio:** nada de verdade é apagado por engano.
- **Tipo:** banco (preparação, sem aplicar) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D10 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **316:** Os 50 pedidos e 20 motoristas de teste continuam na base e entram nos relatórios. O encerramento automático agora muda parte deles para EXPIRED, o que suja também o indicador de expirados. Todos têm marca de origem, então dá para separar com… [docs/MAPBOX.md:208 (50 linhas em 19/12); metadata.source='seed_script' em 100%…]
- **Escopo — fazer:**
  1. Contar e exportar para local privado as linhas com `metadata.source = seed_script` e os motoristas ligados só a elas.
  2. Escrever a migration idempotente na ordem das chaves estrangeiras.
  3. Travar `scripts/seed-database.ts` para recusar a URL de produção.
- **Escopo — NÃO fazer:** não apagar nada nesta etapa; não versionar a cópia.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo); `scripts/seed-database.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Contagem registrada (esperado: 50 pedidos e 20 motoristas)
  - [ ] `npm run seed` com a URL de produção → sai com erro
  - [ ] PR mergeada na `main` com checks verdes
- **Evidência a anexar no fechamento:** link da PR, aprovação e saída do teste em banco descartável.
- **Rollback:** fechar a PR; nada foi aplicado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E039 — Apagar os pedidos e motoristas de teste da produção

- **Rastreio:** 316 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 2 · depois de E038 · paralelizável com E034, E035, E036, E037
- **Objetivo de negócio:** os relatórios começam limpos antes do primeiro pedido real.
- **Tipo:** banco (dado) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D10 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **316:** Os 50 pedidos e 20 motoristas de teste continuam na base e entram nos relatórios. O encerramento automático agora muda parte deles para EXPIRED, o que suja também o indicador de expirados. Todos têm marca de origem, então dá para separar com… [docs/MAPBOX.md:208 (50 linhas em 19/12); metadata.source='seed_script' em 100%…]
- **Escopo — fazer:**
  1. Aplicar a migration aprovada.
  2. Atualizar os caches de estatística.
- **Escopo — NÃO fazer:** não tocar em linha sem a marca de origem.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo)
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (consulta; cópia em local privado se houver dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `SELECT count(*) FROM lalamove_orders WHERE metadata->>'source'='seed_script'` → 0
  - [ ] Totais do painel iguais a `SELECT count(*) FROM lalamove_orders`
  - [ ] Versão aplicada aparece em `supabase/migrations-ledger.txt`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 316 → resolvido (E039)
- **Evidência a anexar no fechamento:** link da PR, aprovação, local da cópia e consultas de antes e depois.
- **Rollback:** restaurar a partir da cópia registrada e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E040 — Verificar a Onda 2 em produção

- **Rastreio:** 841, 573, 28, 316 (`itens.csv` de 14/12) e os demais IDs da onda
- **Onda / ordem:** Onda 2 · depois de E024–E039 · sequencial
- **Objetivo de negócio:** provar que tela, PDF e banco dizem o mesmo número.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** fecha a onda: reúne E024–E039; os IDs acima são os de maior impacto.
- **Escopo — fazer:**
  1. Comparar cinco totais do painel e do relatório com SELECT no mesmo período.
  2. Repetir o último item do checklist de cada etapa da onda.
- **Escopo — NÃO fazer:** não corrigir aqui o que falhar.
- **Arquivos/objetos esperados:** `src/pages/reports/useReportData.ts`; `src/hooks/useDashboardStats.ts`; `src/hooks/usePredictiveAnalysis.ts`; `src/pages/reports/ReportStatsCards.tsx`; `src/pages/reports/ReportDriversTab.tsx`; `src/components/dashboard/DashboardHeroSection.tsx`; `src/pages/DashboardRedesigned.tsx`; `src/pages/ReportsPage.tsx`; `src/pages/AnalyticsDashboardPage.tsx`
- **Checklist de conclusão:**
  - [ ] Tabela com 5 totais: tela = banco nos 5
  - [ ] Tabela etapa × resultado × prova
  - [ ] Resultado registrado no plano + decisão de fluxo: seguir para E041 / fechar item / reabrir a etapa de origem
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).
