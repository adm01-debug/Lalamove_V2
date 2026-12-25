# Onda 6: cada pessoa vê e muda só o que deve, e nenhuma mudança entra sem passar pelas travas

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E118 — Usar na esteira a mesma versão do Node da produção

- **Rastreio:** 873 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 6 · depois de E004, E116 · paralelizável com E112, E113, E114, E123
- **Objetivo de negócio:** o que passa no teste é o que roda no ar.
- **Tipo:** CI/workflow · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D29 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **873:** A CI testa em Node 22 e a produção é construída em 24.x (última leitura do painel, de novembro). [ci.yml:29 e demais jobs com node-version '22'; .github/toolchain.json node '22'; package.json engines '>=22'…]
- **Escopo — fazer:**
  1. Conferir a versão no painel da Vercel.
  2. Recomendado: subir a CI para 24 com scripts/ci/bump-toolchain.mjs em todos os workflows e fixar engines em '24.x', que a Vercel respeita.
  3. Rodar a suíte inteira antes do merge.
- **Escopo — NÃO fazer:** não misturar com outra atualização de dependência.
- **Arquivos/objetos esperados:** `.github/toolchain.json`; `.github/workflows/ci.yml`; `package.json`; `scripts/ci/bump-toolchain.mjs`; `docs/agentes/deploy.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `node scripts/ci/check-workflow-pins.mjs` → verde
  - [ ] Log do build da Vercel e da esteira com a mesma versão maior
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 873 → resolvido (E118)
- **Evidência a anexar no fechamento:** link da PR, aprovação e id do run.
- **Rollback:** reverter a PR e regerar `docs/ci/README.md`.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E119 — Exigir confirmação para mudar o banco e registrar a regra de aprovação

- **Rastreio:** 872, 817 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 6 · sem dependência direta · paralelizável com E113, E114, E123, E124
- **Objetivo de negócio:** um clique distraído não altera o banco, e fica claro o que espera o dono.
- **Tipo:** CI/workflow + documentação · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D29 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **872:** O valor padrão do botão ainda são três migrations de 22/11, com aplicação real. Nada consulta o ledger antes, a falha ao registrar vira só aviso e não há aprovação. [.github/workflows/apply-migrations.yml:20 (default com 3 arquivos geo), :24 dry_run 'false'…]
  - **817:** Qualquer PR, inclusive de banco e de esteira, entra sem segunda pessoa olhar. O checklist já descreve isso com clareza, mas a decisão do dono não foi registrada. [scripts/ci/github-settings-baseline.json (nao_verificavel_automaticamente:…]
- **Escopo — fazer:**
  1. Tirar o default de files, deixar dry_run 'true' por padrão, pular com aviso a versão que já está no ledger (com opção explícita de forçar) e transformar falha de registro em erro.
  2. Colocar o job no environment Production com aprovador e regerar docs/ci/README.md.
  3. Escrever a decisão com data em `SECURITY_CHECKLIST.md`.
  4. Se D29 pedir aprovação por caminho, criar `.github/CODEOWNERS` com exceção para as PRs automáticas.
- **Escopo — NÃO fazer:** não aplicar nenhuma migration nesta etapa; não travar as PRs automáticas do ledger e do grafo.
- **Arquivos/objetos esperados:** `.github/workflows/apply-migrations.yml`; `docs/agentes/banco.md`; `docs/ci/README.md`; `SECURITY_CHECKLIST.md`; `docs/agentes/github-ci.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Disparo de ensaio com arquivo já aplicado → "já no ledger" e nenhum DDL enviado
  - [ ] Disparo real espera aprovação
  - [ ] Decisão com data no documento
  - [ ] Se escolhido: PR que toca `supabase/migrations` mostra "Review required"
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 872, 817 → resolvido (E119)
- **Evidência a anexar no fechamento:** link da PR, aprovação e id do run · link da PR e saída dos comandos.
- **Rollback:** reverter a PR e regerar `docs/ci/README.md`. reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E120 — Acusar mudança de permissão, de estrutura ou de migration feita fora do processo

- **Rastreio:** 870 (`itens.csv` de 14/12) · OBS-H-01 (anexo H §5; resíduo dos itens 37 e 300)
- **Onda / ordem:** Onda 6 · depois de E001, E002 · paralelizável com E114, E123, E124, E125
- **Objetivo de negócio:** alteração por fora aparece no dia seguinte.
- **Tipo:** CI/workflow · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D29 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):** detalhe reservado (regra 12); partir da linha do item em `itens.csv`.
- **Escopo — fazer:**
  1. Mergear a PR #1744 e fechar a #1630 com a prova, combinando com quem as abriu.
  2. Gerar os dois arquivos de referência da produção e rodar os guardas no workflow agendado.
  3. Ligar as duas verificações que rodam sem banco.
  4. Criar o stub comment-only com esse nome e a exceção em migration-evidence.json, no molde das outras aposentadas.
  5. Fazer check-migration-drift.mjs comparar offline com migrations-ledger.txt nos dois sentidos.
- **Escopo — NÃO fazer:** não versionar dado de tabela; não reaplicar a migration.
- **Arquivos/objetos esperados:** `scripts/db-audit/check-grants-fresh.mjs`; `scripts/db-audit/check-manifest-fresh.mjs`; `.github/workflows/contexto.yml`; `supabase/migrations/_superseded/README.md`; `scripts/db-audit/migration-evidence.json`; `scripts/db-audit/check-migration-drift.mjs`; `scripts/ci/migration-data-futura-baseline.json`; `scripts/ci/migrations-least-privilege-baseline.json`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Run agendado com os passos de permissões e manifesto verdes
  - [ ] Permissão extra num banco descartável → vermelho
  - [ ] `node scripts/db-audit/check-migration-drift.mjs` → verde com a exceção e vermelho sem ela
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 870, OBS-H-01 → resolvido (E120)
- **Evidência a anexar no fechamento:** link da PR, aprovação e id do run.
- **Rollback:** reverter a PR e regerar `docs/ci/README.md`.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E121 — Acusar arquivo e função que ninguém usa

- **Rastreio:** 600 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 6 · depois de E064, E118 · paralelizável com E114, E123, E124, E125
- **Objetivo de negócio:** código morto não volta a se acumular.
- **Tipo:** CI/workflow · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D29 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **600:** Arquivo e export sem uso continuam sem detecção; só dependência de runtime órfã é vigiada. [grep knip|ts-prune em package.json, .github e scripts = 0; scripts/ci/check-deps-sem-uso.mjs cobre só…]
- **Escopo — fazer:**
  1. Adicionar knip como devDependency com knip.json cobrindo src, scripts e supabase/functions.
  2. Congelar a dívida atual num baseline no estilo dos outros ratchets e falhar só em item novo no job guards-qualidade.
- **Escopo — NÃO fazer:** não apagar código aqui.
- **Arquivos/objetos esperados:** `package.json`; `.github/workflows/ci.yml`; `scripts/ci/README.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `npx knip` com o baseline → 0
  - [ ] Arquivo órfão de teste → vermelho
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 600 → resolvido (E121)
- **Evidência a anexar no fechamento:** link da PR, aprovação e id do run.
- **Rollback:** reverter a PR e regerar `docs/ci/README.md`.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E122 — Medir a velocidade das telas e resumir o resultado na PR

- **Rastreio:** 582, 603 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 6 · depois de E121 · paralelizável com E114, E123, E124, E125
- **Objetivo de negócio:** lentidão nova aparece antes de chegar ao usuário.
- **Tipo:** CI/workflow · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D29 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **582:** Não há medição de desempenho da tela na CI além do teto de tamanho do bundle. [grep lighthouse|lhci em .github, package.json e scripts = 0; existe só scripts/ci/bundle-budget.mjs…]
  - **603:** Nenhum workflow comenta na PR o link de prévia nem o resumo de qualidade. [Nenhum dos 11 workflows cria comentário em PR; `pull-requests: write` só aparece em graphify-diario…]
- **Escopo — fazer:**
  1. Trabalho não obrigatório que roda Lighthouse em `/auth` e `/orders`.
  2. Um único comentário por PR com prévia, tamanho do pacote e notas, atualizado a cada push.
  3. Se D29 dispensar o comentário, publicar só o relatório.
- **Escopo — NÃO fazer:** não usar secret privilegiado; não bloquear merge.
- **Arquivos/objetos esperados:** `.github/workflows/ci.yml`; `performance-budget.json`; `docs/ci/README.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Run de PR mostra as notas
  - [ ] Segundo push atualiza o mesmo comentário
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 582, 603 → resolvido (E122)
- **Evidência a anexar no fechamento:** link da PR, aprovação e id do run.
- **Rollback:** reverter a PR e regerar `docs/ci/README.md`.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E123 — Trocar testes que só leem texto por testes que executam

- **Rastreio:** OBS-J-01 (anexo J §5 e anexo R (etapa 073, priority-fee); resíduo do item 889)
- **Onda / ordem:** Onda 6 · depois de E065 · paralelizável com E121, E122, E124, E125
- **Objetivo de negócio:** teste verde passa a significar que funciona.
- **Tipo:** teste automatizado · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **OBS-J-01:** O caso cancel-204 foi corrigido, mas hoje 32 testes de edge e 46 do front leem arquivos-fonte. Parte é guarda legítima; em 38 dos 46 do front uma varredura simples não achou renderização nem importação do módulo. priority-fee.test.ts, por exemplo… [grep -rl readTextFile supabase/functions --include=*.test.ts = 32; grep -rl readFileSync src em testes = 46…]
- **Escopo — fazer:**
  1. Classificar os 78 arquivos em guarda ou prova de comportamento e registrar a lista.
  2. Converter os de comportamento da Lalamove, começando por `priority-fee.test.ts`.
  3. Contagem com teto que só desce.
- **Escopo — NÃO fazer:** não apagar guarda legítima.
- **Arquivos/objetos esperados:** `supabase/functions/lalamove-api/priority-fee.test.ts`; `scripts/ci/check-test-inventory.mjs`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Lista dos 78 classificada na PR
  - [ ] `priority-fee.test.ts` executa a recusa da Lalamove
  - [ ] Teto registrado e menor que 78
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: OBS-J-01 → resolvido (E123)
- **Evidência a anexar no fechamento:** link da PR e log da esteira.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E124 — Testar papéis, passkey e redefinição de senha executando o código

- **Rastreio:** OBS-J-02 (anexo J §2 e §9; anexo R, linha QA-246; resíduo dos itens 93, 121 e 454)
- **Onda / ordem:** Onda 6 · depois de E093 · paralelizável com E121, E122, E123, E125
- **Objetivo de negócio:** mudança no login não quebra o acesso sem ninguém ver.
- **Tipo:** teste automatizado · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **OBS-J-02:** useRole e useWebAuthn só aparecem simulados em testes de outras telas; usePasswordResetActions e MapsSettingsPage não aparecem em nenhum; useJobQueue, OrderDetailModal e ImportCSVDialog não são montados em teste próprio. [Busca de import e de nome em src/**/*.test.*: 0 importações para esses módulos…]
- **Escopo — fazer:**
  1. Escrever primeiro os testes de useRole, useWebAuthn e usePasswordResetActions (sucesso, erro e invalidação dos cartões).
  2. Depois montar OrderDetailModal, ImportCSVDialog e MapsSettingsPage com carregando, erro e dados.
- **Escopo — NÃO fazer:** não mudar comportamento.
- **Arquivos/objetos esperados:** `src/hooks/useRole.ts`; `src/hooks/useWebAuthn.ts`; `src/hooks/usePasswordResetActions.ts`; `src/hooks/useJobQueue.ts`; `src/pages/MapsSettingsPage.tsx`; `src/components/orders/OrderDetailModal.tsx`; `src/components/orders/ImportCSVDialog.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Testes próprios de `useRole`, `useWebAuthn` e `usePasswordResetActions` com sucesso e erro → verdes
  - [ ] `OrderDetailModal`, `ImportCSVDialog` e `MapsSettingsPage` montados em teste
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: OBS-J-02 → resolvido (E124)
- **Evidência a anexar no fechamento:** link da PR e log da esteira.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E125 — Testar a autorização das sete funções sem teste e o despacho das cinco maiores

- **Rastreio:** OBS-J-03 (anexo J §4 e §6; resíduo dos itens 888 e 123)
- **Onda / ordem:** Onda 6 · depois de E104, E116 · paralelizável com E121, E122, E123, E124
- **Objetivo de negócio:** função nova sem proteção é pega antes do merge.
- **Tipo:** teste automatizado · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** detalhe reservado (regra 12); partir da linha do item em `itens.csv`.
- **Escopo — fazer:**
  1. Para as 7, criar teste de autorização (sem token, papel errado, papel certo) e de corpo inválido.
  2. Nas 5 grandes, exportar o handler e testar o despacho por ação com cliente simulado, começando por send-notification.
- **Escopo — NÃO fazer:** não mudar comportamento.
- **Arquivos/objetos esperados:** `supabase/functions/external-companies/index.ts`; `supabase/functions/mcp-query/index.ts`; `supabase/functions/llm-wh/index.ts`; `supabase/functions/dp-sync/index.ts`; `supabase/functions/eventos-inbox/index.ts`; `supabase/functions/send-manual-message/index.ts`; `supabase/functions/singu-sync/index.ts`; `supabase/functions/send-notification/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Cada uma das 7: sem token, papel errado e corpo inválido cobertos
  - [ ] `send-notification` com o handler importado por teste
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: OBS-J-03 → resolvido (E125)
- **Evidência a anexar no fechamento:** link da PR e log da esteira.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E126 — Verificar a Onda 6 em produção

- **Rastreio:** 860, 855, 300, 270 (`itens.csv` de 14/12) e os demais IDs da onda
- **Onda / ordem:** Onda 6 · depois de E096–E125 · sequencial
- **Objetivo de negócio:** provar que cada papel vê só o seu e que as travas seguram.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** fecha a onda: reúne E096–E125; os IDs acima são os de maior impacto.
- **Escopo — fazer:**
  1. Rodar a matriz de E096 com uma conta de cada papel e registrar só "confere" ou "não confere" por ID.
  2. Abrir uma PR de ensaio que viole cada trava e fechá-la sem merge.
- **Escopo — NÃO fazer:** não publicar detalhe de falha aberta.
- **Arquivos/objetos esperados:** `supabase/migrations/`; `supabase/tests/05_policies_rls.sql`; `scripts/ci/github-settings-baseline.json`; `supabase/functions/_shared/contract.ts`; `supabase/functions/_shared/cors.ts`; `supabase/functions/_shared/contract.test.ts`; `src/integrations/supabase/client.ts`; `supabase/migrations/<AAAAMMDDHHMMSS>_invoke_edge_contrato_v2.sql` ⚠ confirmar; `docs/agentes/regras-dominio.md`
- **Checklist de conclusão:**
  - [ ] 100% das células da matriz conferem
  - [ ] Cada trava nova ficou vermelha na PR de ensaio
  - [ ] Tabela etapa × resultado × prova
  - [ ] Resultado registrado no plano + decisão de fluxo: seguir para E127 / fechar item / reabrir a etapa de origem
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).
