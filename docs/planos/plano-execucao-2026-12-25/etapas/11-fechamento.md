# Fechamento: documentos dizem a verdade e nenhum item fica sem destino

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E191 — Corrigir as fichas de pendências que dizem "100% implementado"

- **Rastreio:** 23, 825 (`itens.csv` de 14/12) · OBS-E-10 (docs/pendencias/P-05-e2e-autenticado-ci.md e P-05-snapshot-banco-nao-gerado.md…)
- **Onda / ordem:** Fechamento · sem dependência direta · sequencial
- **Objetivo de negócio:** um agente novo não parte de premissa falsa.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **23:** P-12 foi corrigido, mas P-14 e o README das pendências continuam dizendo que 100% do planejado está implementado. Um agente novo parte de premissa falsa. [docs/pendencias/P-14-analise-correcoes-planejadas.md:3 e :71; docs/pendencias/README.md:20, :22 e :31]
  - **825:** A correção foi posta no topo, mas a seção Decisão ainda afirma que só existem três scripts. [docs/pendencias/P-10-scripts-chaves-legacy.md:5-8 contra :21; ls scripts = 28 entradas]
  - **OBS-E-10:** Dois documentos P-05 desatualizados: um manda o dono criar segredos que não são mais usados e o outro diz que o retrato do banco nunca foi gerado, embora esteja publicado. [docs/pendencias/P-05-e2e-autenticado-ci.md:33-60 (LOVABLE_BROWSER_*) contra…]
- **Escopo — fazer:**
  1. Rebaixar P-14 para parcial e corrigir o README das pendências.
  2. Corrigir P-10, o P-05 dos testes de tela e o P-05 do retrato, renumerando um deles.
- **Escopo — NÃO fazer:** não reabrir pendência concluída.
- **Arquivos/objetos esperados:** `docs/pendencias/P-14-analise-correcoes-planejadas.md`; `docs/pendencias/README.md`; `docs/pendencias/P-10-scripts-chaves-legacy.md`; `docs/pendencias/P-05-e2e-autenticado-ci.md`; `docs/pendencias/P-05-snapshot-banco-nao-gerado.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `grep -n "100%" docs/pendencias/P-14-analise-correcoes-planejadas.md docs/pendencias/README.md` → 0 afirmações de conclusão
  - [ ] `ls docs/pendencias | cut -c1-4 | sort | uniq -d` → vazio
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 23, 825, OBS-E-10 → resolvido (E191)
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E192 — Atualizar deploy, esteira e mapa do repositório nos guias dos agentes

- **Rastreio:** 25, 26 (`itens.csv` de 14/12) · OBS-J-06 (anexo J §1, §8, §12 e quadro final de etapas [x]; anexo R, linha QA-240…)
- **Onda / ordem:** Fechamento · depois de E122 · sequencial
- **Objetivo de negócio:** contagens e estado conferem com o repositório.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **25:** O texto do build quebrado foi marcado como histórico, mas o arquivo ganhou outra contradição: diz que a cobrança impede qualquer merge de chegar à produção e, acima, registra a main publicada em 23/12. [docs/agentes/deploy.md:16 (produção em 9e04fd9), :36-40 (3f7dbaf READY em 23/12) e :119-124 (deploy bloqueado…]
  - **26:** As contagens do guia de CI voltaram a envelhecer: diz 10 workflows e 15 jobs; o repositório tem 11 workflows e 17 jobs no ci.yml (falta graphify-diario.yml na tabela). [docs/agentes/github-ci.md:62 e :102; ls .github/workflows = 11; jobs do ci.yml lidos com YAML = 17]
  - **OBS-J-06:** mapa-repo.md informa piso de cobertura 51/40/43/49 e diz que não há bun.lock; o piso é 46/37/39/44 sobre todo o src e o bun.lock existe. O plano de navegação fala em 70%, o plano Google aponta fixtures numa pasta inexistente e o progresso de QA… [docs/agentes/mapa-repo.md:50-54 × vitest.config.ts:25-37 e bun.lock na raiz…]
- **Escopo — fazer:**
  1. Corrigir o trecho de cobrança em `deploy.md`, as contagens de `github-ci.md` e os pisos de cobertura de `mapa-repo.md`.
  2. Corrigir os planos de navegação e do Google e o progresso de QA.
  3. Decidir com D29 se `bun.lock` sai.
- **Escopo — NÃO fazer:** apontar para o arquivo em vez de repetir número.
- **Arquivos/objetos esperados:** `docs/agentes/deploy.md`; `docs/agentes/github-ci.md`; `docs/agentes/mapa-repo.md`; `docs/planos/PLANO_GOOGLE_MAPS_100_ETAPAS.md`; `docs/qa/05-PROGRESSO.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `ls .github/workflows/*.yml | wc -l` igual ao texto
  - [ ] `node scripts/ci/check-agents-md-integrity.mjs` → verde
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 25, 26, OBS-J-06 → resolvido (E192)
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E193 — Atualizar regras de domínio e o guia da Lalamove

- **Rastreio:** OBS-E-12 (docs/pendencias/_regras-de-negocio.md, "Papéis e MFA", "Fila de aprovações"…) · OBS-D-04 (D_docs_nao_cobertos.md §1 (docs de agentes) e A_frontend.md §4; reconferido no…) · OBS-D-02 (D_docs_nao_cobertos.md §2.2 (31 cenários de falha))
- **Onda / ordem:** Fechamento · depois de E065, E096 · sequencial
- **Objetivo de negócio:** no incidente, o plantão segue um caminho que existe.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **OBS-E-12:** O resumo de regras usado pelos agentes está vencido: cita tela e canal do Bitrix, credenciais antigas, 17 rotas com MFA, um hook que não existe, escalonamento desligado por padrão e diz que o merge aplica migration. [docs/pendencias/_regras-de-negocio.md:8,17,20-23,34; docs/agentes/regras-dominio.md:54,63…]
  - **OBS-D-04:** O guia que o agente lê antes de mexer na Lalamove lista ações da UAPI já removidas e tamanhos de arquivo velhos. O runbook de bloqueio manda chamar o 'proxy unificado' e subir outra instância dele, e esse proxy nunca existiu: em um incidente o… [docs/agentes/lalamove-api.md:13-15 lista order-detail, order-status, search-orders, cancel-order…]
  - **OBS-D-02:** A coluna de comportamento atual ainda diz que há chave no bundle, que não há prazo de cotação, idempotência, retry, timeout nem controle de taxa. O docs/agentes/lalamove-api.md manda os agentes lerem este arquivo, então eles podem refazer trabalho… [docs/LALAMOVE_FAILURE_SIMULATION.md linhas A1-A5, B1-B6, C4-C6, D1, D3-D5, E1-E6, sem carimbo…]
- **Escopo — fazer:**
  1. Reduzir `_regras-de-negocio.md` a um ponteiro e corrigir `regras-dominio.md` e P-15.
  2. Atualizar as ações reais do portal e reescrever a seção 3 do runbook.
  3. Reconferir os 31 cenários de falha ou carimbar o arquivo como histórico.
- **Escopo — NÃO fazer:** não mudar código.
- **Arquivos/objetos esperados:** `docs/pendencias/_regras-de-negocio.md`; `docs/agentes/regras-dominio.md`; `docs/pendencias/P-15-pipeline-escalonamento-alertas.md`; `docs/agentes/lalamove-api.md`; `docs/RUNBOOK_LALAMOVE.md`; `docs/LALAMOVE_FAILURE_SIMULATION.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Cada ação citada em `docs/agentes/lalamove-api.md` existe no `switch` da edge
  - [ ] `grep -in "proxy unificado" docs/RUNBOOK_LALAMOVE.md` → 0
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: OBS-E-12, OBS-D-04, OBS-D-02 → resolvido (E193)
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E194 — Corrigir a descrição do recebimento de eventos em toda a documentação

- **Rastreio:** 574, 837 (`itens.csv` de 14/12) · OBS-D-03 (D_docs_nao_cobertos.md §2.16 (assinatura do webhook), mesma falha em outros…) · OBS-F-03 (F_fluxos.md, Fluxo 3, elo 7 (envelope 'evaluation'))
- **Onda / ordem:** Fechamento · sem dependência direta · sequencial
- **Objetivo de negócio:** quem integrar pela documentação não repete o defeito.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **574:** Resta uma frase dizendo que o webhook tem barreira por IP, o que o mesmo documento nega. [docs/API_CONTRACTS.md:290 ("lalamove-webhook com IP/HMAC") contra :217 e :229]
  - **837:** A correção foi colada embaixo, mas o exemplo errado de assinatura, a lista de eventos e o bloco de IPs confiáveis continuam no documento. [docs/WEBHOOK_HANDLER.md:13-29 e :50-58; eventos reais em docs/LALAMOVE_API_V3.md:555-560…]
  - **OBS-D-03:** O item 837 corrigiu só o WEBHOOK_HANDLER.md. Os outros mostram a assinatura no cabeçalho sobre o corpo inteiro, listam o evento DRIVER_LOCATION_UPDATE como se a Lalamove o enviasse e citam Redis, que não existe; o guia dos agentes ainda fala em 5… [docs/API_REFERENCE.md:167-215; docs/ARCHITECTURE.md:247-268; docs/TROUBLESHOOTING.md:47-60…]
  - **OBS-F-03:** O webhook já foi corrigido (item 845), mas o documento de API ainda mostra a resposta dentro de 'evaluation' e com nomes antigos. Foi essa forma que deixou os avisos mudos; quem integrar pela doc repete o defeito. [docs/API_REFERENCE.md:86-112 ({success, evaluation:{requiresManual,...}}) ×…]
- **Escopo — fazer:**
  1. Trocar o exemplo de assinatura, a lista de eventos e o bloco de IPs em `WEBHOOK_HANDLER.md`.
  2. Nos outros quatro documentos, resumo curto com link para ele.
  3. Trocar o exemplo de resposta da avaliação de motorista.
- **Escopo — NÃO fazer:** não copiar segredo nem exemplo real.
- **Arquivos/objetos esperados:** `docs/WEBHOOK_HANDLER.md`; `docs/API_CONTRACTS.md`; `docs/API_REFERENCE.md`; `docs/ARCHITECTURE.md`; `docs/TROUBLESHOOTING.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `grep -rn "DRIVER_LOCATION_UPDATE" docs/API_REFERENCE.md docs/ARCHITECTURE.md docs/TROUBLESHOOTING.md` → 0
  - [ ] `node scripts/docs/verificar-docs-realtime.mjs` → verde
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 574, 837, OBS-D-03, OBS-F-03 → resolvido (E194)
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E195 — Tirar o Bitrix24 e o futuro já entregue do README e do histórico

- **Rastreio:** 814, 819, 816 (`itens.csv` de 14/12)
- **Onda / ordem:** Fechamento · depois de E179 · sequencial
- **Objetivo de negócio:** a porta de entrada do projeto descreve o sistema de hoje.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **814:** O código saiu, mas a documentação principal ainda descreve o Bitrix24 como ativo: README, checklist de segurança, tabela de crons, fila de jobs e o relatório de auditoria. [README.md:53,56,226,430,469,532,565,727,838-866,1019,1126,1180,1207,1230,1281…]
  - **819:** A versão 1.6.0 foi corrigida, mas o roadmap ainda mostra como futuro o PWA, o modo escuro, as notificações, os papéis e permissões e a API documentada, que já existem. [CHANGELOG.md:465-474; public/sw.js, src/hooks/useTheme.ts, src/lib/roles.ts e docs/API_CONTRACTS.md existem]
  - **816:** A tabela foi corrigida, mas o parágrafo seguinte ainda manda não recriar audit_log, e faltam as notas de cache_refresh_log e job_queue_processing_log, que existem e são usadas. [docs/MIGRATION_RECONCILIATION_2026-11.md:32 (revertida) contra :45-53 (item 3: NÃO recriar)…]
- **Escopo — fazer:**
  1. Remover ou marcar como descontinuado em cada ponto, seguindo o texto já certo de docs/ARCHITECTURE.md:659-666 e AGENTS.md:127.
  2. Não alterar CHANGELOG nem relatórios históricos datados.
  3. Refazer as listas 1.7.0 e 2.0.0 só com o que ainda não existe ou remover o roadmap e apontar para docs/pendencias.
  4. Tirar audit_log do item 3 da decisão e acrescentar que cache_refresh_log e job_queue_processing_log foram criadas em 20261123150000 e 20261123160000.
- **Escopo — NÃO fazer:** não alterar relatórios datados.
- **Arquivos/objetos esperados:** `README.md`; `CHANGELOG.md`; `docs/CRON_JOBS.md`; `docs/JOB_QUEUE_SYSTEM.md`; `docs/MIGRATION_RECONCILIATION_2026-11.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `grep -in bitrix README.md SECURITY_CHECKLIST.md docs/CRON_JOBS.md docs/JOB_QUEUE_SYSTEM.md` → só linhas que dizem descontinuado
  - [ ] Roadmap do `CHANGELOG.md` sem item já entregue
  - [ ] `docs/MIGRATION_RECONCILIATION_2026-11.md` sem mandar não recriar `audit_log`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 814, 819, 816 → resolvido (E195)
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E196 — Marcar como histórico o que descreve o sistema de novembro

- **Rastreio:** 807, 832, 836 (`itens.csv` de 14/12) · OBS-D-01 (D_docs_nao_cobertos.md §2.5 (linhas 'feito, doc não atualizado')) · OBS-D-05 (D_docs_nao_cobertos.md §2.15 (ADR 001, regra 2))
- **Onda / ordem:** Fechamento · depois de E193 · sequencial
- **Objetivo de negócio:** agente não refaz trabalho pronto.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **807:** O cabeçalho foi corrigido, mas a matriz, o roteiro e os riscos continuam marcando como ausentes coisas que existem e apontando como maior risco chaves que já saíram do código. [docs/LALAMOVE_MASTER_ANALYSIS.md:350-399 e :465-470; em src não há mais as chaves citadas; edição de pedido…]
  - **832:** O guia Mapbox ainda manda ler as decisões na cópia antiga e a cópia continua no repositório com 114 caixas em aberto. Só foi acrescentado um aviso. [docs/MAPBOX.md:279-283; claude/mapbox-x-lalamove-v2-plano-100-etapas-2026-11-21.md existe]
  - **836:** O registro passou a "Aceito", mas a regra 2 ainda descreve um padrão que o banco não usa (bloqueio com FOR ALL USING false). [docs/adr/001-rls-first-architecture.md:17-22; padrão real em…]
  - **OBS-D-01:** O documento serve de continuidade e ainda diz que o enum de status não cobre os valores gravados, que os serviços extras usam códigos de outro mercado, que o webhook oficial é rejeitado e que o dono precisa liberar os PRs 134 e 132. Não tem aviso de… [docs/PLANO_ESTADO_LALAMOVE_V2_2026-11-21.md:89,171-178,190-196 sem carimbo…]
  - **OBS-D-05:** O item 836 mudou só o status para Aceito. O texto continua exigindo uma policy de bloqueio que o banco não usa; o padrão real é RLS ligada sem policy (nega por padrão) mais policies por papel. Um agente pode criar policies inúteis. [docs/adr/001-rls-first-architecture.md, seção Decisão, regra 2…]
- **Escopo — fazer:**
  1. Aviso datado em `PLANO_ESTADO` e nas seções 9 a 11 do documento-mestre da Lalamove.
  2. Reescrever a regra 2 do ADR 001 com o padrão real.
  3. Conferir as decisões M1 a M10 no plano novo do Mapbox, trocar o link e apagar a cópia.
- **Escopo — NÃO fazer:** não apagar decisão registrada.
- **Arquivos/objetos esperados:** `docs/PLANO_ESTADO_LALAMOVE_V2_2026-11-21.md`; `docs/LALAMOVE_MASTER_ANALYSIS.md`; `docs/adr/001-rls-first-architecture.md`; `docs/MAPBOX.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Primeira tela dos dois documentos traz o aviso com data
  - [ ] `test -e claude/mapbox-x-lalamove-v2-plano-100-etapas-2026-11-21.md` → ausente
  - [ ] `grep -n "USING (false)" docs/adr/001-rls-first-architecture.md` → 0 como regra
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 807, 832, 836, OBS-D-01, OBS-D-05 → resolvido (E196)
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E197 — Fechar o plano de telas com a conta certa e as decisões registradas

- **Rastreio:** 75 (`itens.csv` de 14/12)
- **Onda / ordem:** Fechamento · depois de E170 · sequencial
- **Objetivo de negócio:** o plano de 190 etapas termina, em vez de ficar em 184.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D35 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **75:** O plano de front está datado e com contagem única; falta a reunião com o dono para as 7 etapas em aberto. A soma também não fecha: 184 prontas + 7 abertas = 191, porque a etapa 169 está numerada duas vezes. [docs/planos/PLANO_FRONTEND_190_ETAPAS.md:3 e :1102 (commit 7607241c, #1639); título '### 169' duplicado.]
- **Escopo — fazer:**
  1. Desfazer a numeração repetida da etapa 169 e corrigir os totais.
  2. Registrar as respostas das etapas em aberto; as etapas 137 e 177 saem como "não fazer" (itens 447 e 599).
- **Escopo — NÃO fazer:** não abrir trabalho novo.
- **Arquivos/objetos esperados:** `docs/planos/PLANO_FRONTEND_190_ETAPAS.md`; `docs/planos/README.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `grep -oE "^### [0-9]+" docs/planos/PLANO_FRONTEND_190_ETAPAS.md | sort | uniq -d` → vazio
  - [ ] Concluídas + abertas = 190
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 75 → resolvido (E197)
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E198 — Reconciliar o inventário: todo ID com destino

- **Rastreio:** todos os 314 IDs abertos do inventário (matriz)
- **Onda / ordem:** Fechamento · depois de E190–E197 · sequencial
- **Objetivo de negócio:** nada fica esquecido.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** 314 itens abertos em 25/12, todos na `matriz_rastreabilidade.md`.
- **Escopo — fazer:**
  1. Dar a cada ID da matriz um destino: resolvido (etapa e prova), bloqueado (decisão) ou descartado (motivo).
  2. Atualizar o `itens.csv` da auditoria de 14/12 com o estado final e tirar o cabeçalho repetido.
- **Escopo — NÃO fazer:** não marcar resolvido sem prova.
- **Arquivos/objetos esperados:** `docs/planos/plano-execucao-2026-12-25/matriz_rastreabilidade.md`; `docs/auditorias/orfaos-e-pendencias-2026-12-14/itens.csv`
- **Checklist de conclusão:**
  - [ ] Contagem de linhas da matriz sem destino → 0
  - [ ] Linhas do `itens.csv` com estado diferente do da matriz → 0
  - [ ] PR mergeada na `main` com checks verdes
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E199 — Publicar o relatório final de cobertura

- **Rastreio:** todos os 314 IDs abertos do inventário (matriz)
- **Onda / ordem:** Fechamento · depois de E198 · sequencial
- **Objetivo de negócio:** o dono recebe em uma página o que foi feito e o que falta.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** 314 itens abertos em 25/12, todos na `matriz_rastreabilidade.md`.
- **Escopo — fazer:**
  1. Uma página: resolvidos, bloqueados por decisão, descartados, custo novo assumido e o que mudou para quem usa.
- **Escopo — NÃO fazer:** não repetir a matriz.
- **Arquivos/objetos esperados:** `docs/planos/plano-execucao-2026-12-25/RELATORIO_FINAL.md` (novo)
- **Checklist de conclusão:**
  - [ ] Resolvidos + bloqueados + descartados = total de itens abertos deste plano
  - [ ] PR mergeada na `main` com checks verdes
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E200 — Reauditar só o que foi tocado

- **Rastreio:** todos os 314 IDs abertos do inventário (matriz)
- **Onda / ordem:** Fechamento · depois de E199 · sequencial
- **Objetivo de negócio:** a próxima auditoria começa do zero de verdade.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** 314 itens abertos em 25/12, todos na `matriz_rastreabilidade.md`.
- **Escopo — fazer:**
  1. Sortear 30 IDs resolvidos, ou todos se forem menos, e refazer a verificação de cada um na produção.
  2. Reabrir o que não conferir.
- **Escopo — NÃO fazer:** não ampliar para itens novos: anotar em "Achados fora de escopo".
- **Arquivos/objetos esperados:** `docs/planos/plano-execucao-2026-12-25/matriz_rastreabilidade.md`
- **Checklist de conclusão:**
  - [ ] Tabela com 30 IDs × comando × resultado
  - [ ] Taxa de conferência registrada; abaixo de 95% reabre E198
  - [ ] Resultado registrado no plano + decisão de fluxo: fim
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).
