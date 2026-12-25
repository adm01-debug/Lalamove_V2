# Onda 6: cada pessoa vê e muda só o que deve, e nenhuma mudança entra sem passar pelas travas

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E096 — Escrever a tabela de quem pode o quê

- **Rastreio:** 860, 124, 859, 863 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 6 · depois de E002 · paralelizável com E101, E108, E109, E110
- **Objetivo de negócio:** as regras de acesso saem da cabeça e viram referência única.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D22 (seção 3) — não bloqueia: esta etapa pode ser feita antes da resposta
- **Contexto mínimo (da auditoria):**
  - **860:** detalhe reservado (regra 12).
  - **124:** Operador ainda pode cancelar e editar pedido pago pela API; trocar motorista e taxa de prioridade já exigem gerente. Falta a decisão e um teste que trave a regra escolhida. [supabase/functions/lalamove-api/index.ts:1457-1460 (cancel e edit-order em ['operator']…]
  - **859:** O gerente abre as telas de sessão e chaves da Lalamove, mas gravar token, renovar e ver o estado das chaves dá 'sem permissão', porque o servidor só aceita admin. [src/routes/route-config.ts:249-250 (papel manager); supabase/functions/lalamove-uapi/index.ts:720, :767…]
  - **863:** A tela de permissões mostra dezenas de permissões, mas só 3 mudam algo na interface e nenhuma rota as usa. Desmarcar 'users.roles' do admin tranca as telas de papéis e de permissões. [PermissionGate só em src/pages/IPWhitelistPage.tsx:170, RateLimitDashboardPage.tsx:127…]
- **Escopo — fazer:**
  1. Montar em `docs/agentes/regras-dominio.md` a matriz papel × ação × tela × tabela a partir do código atual.
  2. Marcar as diferenças para as respostas de D22.
- **Escopo — NÃO fazer:** não mudar código; não descrever falha aberta: citar só o ID.
- **Arquivos/objetos esperados:** `docs/agentes/regras-dominio.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Matriz com os 4 papéis e as ações cancelar, editar, trocar motorista, sessão da Lalamove, eventos e permissões
  - [ ] Cada diferença que depende de D22 marcada com o ID na matriz
  - [ ] PR mergeada na `main` com checks verdes
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E097 — Aplicar o papel mínimo para cancelar e editar pedido

- **Rastreio:** 124 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 6 · depois de E021, E096 · paralelizável com E099, E100, E101, E102
- **Objetivo de negócio:** cancelar pedido pago segue a regra escolhida pela empresa.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D22 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **124:** Operador ainda pode cancelar e editar pedido pago pela API; trocar motorista e taxa de prioridade já exigem gerente. Falta a decisão e um teste que trave a regra escolhida. [supabase/functions/lalamove-api/index.ts:1457-1460 (cancel e edit-order em ['operator']…]
- **Escopo — fazer:**
  1. Ajustar o mapa de papéis de `lalamove-api/index.ts` conforme D22, ou manter.
  2. Criar teste que trava o papel mínimo de cada ação.
  3. Se restringir, esconder os botões para operador.
- **Escopo — NÃO fazer:** não mudar outras ações.
- **Arquivos/objetos esperados:** `supabase/functions/lalamove-api/index.ts`; `docs/agentes/regras-dominio.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste de papéis → verde
  - [ ] Com conta de operador, a ação cancelar responde o que D22 definiu (403 ou 200)
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 124 → resolvido (E097)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E098 — Alinhar as telas de permissões e da Lalamove ao que cada papel pode

- **Rastreio:** 863, 859 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 6 · depois de E096 · paralelizável com E099, E100, E102, E103
- **Objetivo de negócio:** ninguém abre tela que só dá erro, e o administrador não se tranca para fora.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D22 (seção 3) — bloqueia só os passos marcados com "espera"; o resto pode ser feito já
- **Contexto mínimo (da auditoria):**
  - **863:** A tela de permissões mostra dezenas de permissões, mas só 3 mudam algo na interface e nenhuma rota as usa. Desmarcar 'users.roles' do admin tranca as telas de papéis e de permissões. [PermissionGate só em src/pages/IPWhitelistPage.tsx:170, RateLimitDashboardPage.tsx:127…]
  - **859:** O gerente abre as telas de sessão e chaves da Lalamove, mas gravar token, renovar e ver o estado das chaves dá 'sem permissão', porque o servidor só aceita admin. [src/routes/route-config.ts:249-250 (papel manager); supabase/functions/lalamove-uapi/index.ts:720, :767…]
- **Escopo — fazer:**
  1. Travar na tela a caixa `users.roles` do papel admin, com explicação.
  2. Cobrir com teste.
  3. Recomendado: /settings/uapi passa a ser só de admin; em /settings/lalamove o gerente continua vendo carteira e serviços, e o bloco de token e chaves aparece só para admin, sem disparar a consulta (espera D22).
  4. Não afrouxar o servidor (espera D22).
  5. Regerar o inventário de rotas (espera D22).
  6. Listar só as permissões usadas por algum `PermissionGate`, com aviso de que o acesso é definido pelo papel (espera D22).
- **Escopo — NÃO fazer:** não esconder as outras permissões ainda (etapa E098); não afrouxar o servidor; não apagar linhas da matriz no banco.
- **Arquivos/objetos esperados:** `src/pages/PermissionsPage.tsx`; `src/routes/route-config.ts`; `src/pages/UAPISettingsPage.tsx`; `src/pages/LalamoveSettingsPage.tsx`; `inventario/estado/rotas.json`; `docs/agentes/regras-dominio.md`; `src/pages/RolesPage.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste: a caixa `users.roles` do admin aparece marcada e desabilitada
  - [ ] Teste: gerente barrado em `/settings/uapi`; em `/settings/lalamove` não há chamada às chaves
  - [ ] Teste: a tela lista só permissões presentes no código
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: a caixa aparece travada em /permissions (captura ou log)
  - [ ] Em produção: com conta de gerente não aparece "sem permissão" (captura ou log)
  - [ ] Em produção: a tela mostra a lista reduzida e o aviso (captura ou log)
  - [ ] Inventário atualizado: 863, 859 → resolvido (E098)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E099 — Preparar a regra única de papel mínimo no banco

- **Rastreio:** 860 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 6 · depois de E096 · paralelizável com E097, E098, E101, E108
- **Objetivo de negócio:** uma regra só vale para todas as tabelas.
- **Tipo:** banco (preparação, sem aplicar) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D22 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):** detalhe reservado (regra 12); partir da linha do item em `itens.csv`.
- **Escopo — fazer:**
  1. Criar a função de papel mínimo com a mesma checagem de validade de `has_role`.
  2. Reescrever as regras das três tabelas do item conforme a matriz.
  3. Incluir casos negativos em `supabase/tests/05_policies_rls.sql`.
- **Escopo — NÃO fazer:** não aplicar em produção.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo); `supabase/tests/05_policies_rls.sql`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `bash supabase/tests/run.sh` → verde com sem papel, papel vencido, operador e gerente
  - [ ] PR mergeada na `main` com checks verdes
- **Evidência a anexar no fechamento:** link da PR, aprovação e saída do teste em banco descartável.
- **Rollback:** fechar a PR; nada foi aplicado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E100 — Aplicar a regra única de papel mínimo

- **Rastreio:** 860 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 6 · depois de E099 · paralelizável com E097, E098, E101, E108
- **Objetivo de negócio:** quem não tem papel ativo não lê nem altera.
- **Tipo:** banco (DDL/RLS/rotina) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D22 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):** detalhe reservado (regra 12); partir da linha do item em `itens.csv`.
- **Escopo — fazer:**
  1. Aplicar a migration aprovada e repetir os casos negativos com contas de teste.
- **Escopo — NÃO fazer:** não mexer em outras tabelas.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo)
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (consulta; cópia em local privado se houver dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Conta sem papel lê 0 linhas nas tabelas do item
  - [ ] Conta de operador lê o que a matriz diz
  - [ ] Versão aplicada aparece em `supabase/migrations-ledger.txt`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 860 → resolvido (E100)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois e versão aplicada.
- **Rollback:** aplicar o SQL de volta da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E101 — Pedir o segundo fator onde o banco já o exige

- **Rastreio:** OBS-G-04 (anexo G §3 e §4 (efeito da correção do item 855); resíduo dos itens 855 e 856)
- **Onda / ordem:** Onda 6 · depois de E008 · paralelizável com E097, E099, E100, E104
- **Objetivo de negócio:** o administrador não é barrado depois de preencher tudo.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D23 (seção 3) — bloqueia só os passos marcados com "espera"; o resto pode ser feito já
- **Contexto mínimo (da auditoria):**
  - **OBS-G-04:** Desde 20270109090000 gravar em alert_configurations exige segundo fator, mas /alert-configurations e /settings não o pedem. Quem entra sem ele vê 'Configurações salvas com sucesso!' em /settings sem nada gravado, e em /alert-configurations recebe… [supabase/migrations/20270109090000_mfa_exigido_nas_tabelas_de_seguranca.sql (item 4; versão no ledger)…]
- **Escopo — fazer:**
  1. Exigir segundo fator em `/alert-configurations`.
  2. Em `/settings`, pedir ao abrir ou só ao salvar, conforme a resposta (espera D23).
  3. Regerar o inventário de rotas.
- **Escopo — NÃO fazer:** não relaxar a regra do banco.
- **Arquivos/objetos esperados:** `src/routes/route-config.ts`; `inventario/estado/rotas.json`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste de rota: sem segundo fator, `/alert-configurations` leva à verificação
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: salvar um alerta com segundo fator grava (captura ou log)
  - [ ] Inventário atualizado: OBS-G-04 → resolvido (E101)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E102 — Preparar a exigência de segundo fator nas demais configurações

- **Rastreio:** 855 (`itens.csv` de 14/12) · OBS-G-03 (anexo G §3 (tabela); resíduo do item 855)
- **Onda / ordem:** Onda 6 · depois de E096, E101 · paralelizável com E097, E098, E104, E108
- **Objetivo de negócio:** conta de administrador roubada não muda configuração sensível.
- **Tipo:** banco (preparação, sem aplicar) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D23 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):** detalhe reservado (regra 12); partir da linha do item em `itens.csv`.
- **Escopo — fazer:**
  1. Escrever a migration no molde de `20270110003000`, para as tabelas listadas no anexo G, seção 3.
  2. Conferir que toda tela que grava nelas já pede segundo fator.
- **Escopo — NÃO fazer:** não aplicar em produção.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo); `supabase/tests/04_rls_negativa.sql`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `bash supabase/tests/run.sh` → verde: administrador sem segundo fator não grava; com, grava
  - [ ] PR mergeada na `main` com checks verdes
- **Evidência a anexar no fechamento:** link da PR, aprovação e saída do teste em banco descartável.
- **Rollback:** fechar a PR; nada foi aplicado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E103 — Aplicar o segundo fator nas demais configurações

- **Rastreio:** 855 (`itens.csv` de 14/12) · OBS-G-03 (anexo G §3 (tabela); resíduo do item 855)
- **Onda / ordem:** Onda 6 · depois de E102 · paralelizável com E097, E098, E104, E108
- **Objetivo de negócio:** mudar permissão, mensagem ou orçamento exige a segunda confirmação.
- **Tipo:** banco (DDL/RLS/rotina) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D23 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):** detalhe reservado (regra 12); partir da linha do item em `itens.csv`.
- **Escopo — fazer:**
  1. Aplicar a migration aprovada.
  2. Abrir cada tela afetada e gravar com segundo fator.
- **Escopo — NÃO fazer:** não mudar leitura além do que a migration traz.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo)
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (consulta; cópia em local privado se houver dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Gravação com segundo fator → 1 linha; sem → recusada
  - [ ] Cada tela afetada grava em produção
  - [ ] Versão aplicada aparece em `supabase/migrations-ledger.txt`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 855, OBS-G-03 → resolvido (E103)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois e versão aplicada.
- **Rollback:** aplicar o SQL de volta da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E104 — Endurecer a conferência de papel comum das funções do servidor

- **Rastreio:** OBS-G-02 (anexo G §9; resíduo do item 861)
- **Onda / ordem:** Onda 6 · depois de E100 · paralelizável com E102, E103, E105, E106
- **Objetivo de negócio:** papel retirado deixa de valer na hora.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D23 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):** detalhe reservado (regra 12); partir da linha do item em `itens.csv`.
- **Escopo — fazer:**
  1. Aplicar a correção descrita no anexo G, seção 9, em `_shared/auth.ts`.
  2. Corrigir o comentário do arquivo e cobrir os três casos em teste.
- **Escopo — NÃO fazer:** não mudar as chamadas internas.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/auth.ts`; `supabase/functions/_shared/auth.test.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `deno test --allow-all --no-check supabase/functions/_shared/auth.test.ts` → verde com os três casos novos
  - [ ] Conta de teste com papel desativado → recusada
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: OBS-G-02 → resolvido (E104)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E105 — Testar as regras de acesso das oito tabelas mais sensíveis

- **Rastreio:** OBS-J-05 (anexo J §15 e anexo G (item AT-12); resíduo dos itens 188 e 196)
- **Onda / ordem:** Onda 6 · depois de E100, E103 · paralelizável com E104, E106, E107, E108
- **Objetivo de negócio:** uma migration nova não abre o que estava fechado.
- **Tipo:** teste automatizado · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** detalhe reservado (regra 12); partir da linha do item em `itens.csv`.
- **Escopo — fazer:**
  1. Estender run.sh para extrair também as policies dessas oito tabelas e acrescentar casos: sem papel, viewer, operator, e admin sem segundo fator tentando ler e gravar.
- **Escopo — NÃO fazer:** não mudar regra de acesso.
- **Arquivos/objetos esperados:** `supabase/tests/04_rls_negativa.sql`; `supabase/tests/run.sh`; `supabase/tests/00_stubs.sql`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `bash supabase/tests/run.sh` → verde com as 12 tabelas
  - [ ] Retirar uma regra num banco descartável deixa o teste vermelho
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: OBS-J-05 → resolvido (E105)
- **Evidência a anexar no fechamento:** link da PR e log da esteira.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E106 — Decidir a leitura de telefones e preparar o caminho mascarado

- **Rastreio:** 796 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 6 · depois de E096 · paralelizável com E104, E105, E108, E109
- **Objetivo de negócio:** cada papel vê do telefone só o que precisa.
- **Tipo:** banco (preparação, sem aplicar) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D22 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):** detalhe reservado (regra 12); partir da linha do item em `itens.csv`.
- **Escopo — fazer:**
  1. Com D22 = mascarar: escrever a função de leitura de lista e detalhe com máscara por papel.
  2. Com D22 = mostrar: registrar a decisão e escrever a migration que apaga as três visões sem uso.
- **Escopo — NÃO fazer:** não fechar a tabela ainda.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo); `docs/agentes/regras-dominio.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Teste SQL por papel com a saída esperada
  - [ ] PR mergeada na `main` com checks verdes
- **Evidência a anexar no fechamento:** link da PR, aprovação e saída do teste em banco descartável.
- **Rollback:** fechar a PR; nada foi aplicado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).
