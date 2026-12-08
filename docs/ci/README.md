# Workflows de CI — o que cada um faz

> **Gerado por `scripts/ci/render-workflow-docs.mjs`.** Não edite à mão: o
> `--check` falha se este arquivo divergir do bloco `# docs:` de cada workflow.
> Para mudar o que está aqui, mude o bloco no YAML.

**7 workflows.**

| Workflow | Arquivo | Gatilho | O que prova | Quando falha | Quem é avisado | Custo/sem (min) | Falha (7 d) |
|---|---|---|---|---|---|---|---|
| Apply Migrations (manual) | [`apply-migrations.yml`](../../.github/workflows/apply-migrations.yml) | dispatch manual, com o token do Supabase que a CI nao tem (o apply de DDL em producao e decisao do dono) | cada arquivo de supabase/migrations/ listado foi aplicado em requisicao propria e registrado no ledger supabase_migrations.schema_migrations | o apply para naquele arquivo e a etapa fica vermelha com o erro da Management API no log; os anteriores ja registrados permanecem | o dono, pelo proprio run vermelho do dispatch | — | — |
| CI/CD | [`ci.yml`](../../.github/workflows/ci.yml) | push em main/develop e pull request para main | tipagem, testes, build, seguranca, contrato das edges, guarda de AGENTS.md/docs/agentes e as suites SQL de geo passam; na main roda tambem o teste de I/O das edges e o deploy | o job fica vermelho e o required check da PR bloqueia o merge enquanto nao ficar verde | o autor do push pelo PR e pelo e-mail do GitHub Actions; o dono, pelo run vermelho em main | — | — |
| Contexto para agentes de IA (10 min) | [`contexto.yml`](../../.github/workflows/contexto.yml) | push em main que toque código, banco, scripts das automações, e2e ou docs/contexto/regras/manual/; a cada hora (minuto 3); dispatch | branch contexto com docs/contexto/{codigo,supabase,regras}/ regerados das três fontes de verdade (código em main, banco oficial iecgydonctmabiijadsf, código+migrations+manual/) e docs/contexto/00-INDEX.md montado a partir dos manifests | falha fatal de produtor reprova o workflow; fontes com artefato publicam e as demais mantêm a última versão; erro de download impede a publicação | ninguém (a branch contexto é a prova; errors.md em supabase/ e 11-GLOSSARIO-E-LACUNAS.md em regras/ listam seções com falha e lacunas) | — | — |
| Deploy Edge Functions | [`deploy-edges.yml`](../../.github/workflows/deploy-edges.yml) | push em main que mexa em supabase/functions/** ou no config.toml; dispatch manual | cada edge alterada foi publicada no projeto iecgydonctmabiijadsf com o SUPABASE_ACCESS_TOKEN de secret e respondeu ao health check | a publicacao para na function que falhou e o run fica vermelho; as ja publicadas permanecem no ar | o autor do push pelo run vermelho em main — o token do Supabase nunca aparece no log | — | — |
| E2E autenticado por papel | [`e2e-autenticado.yml`](../../.github/workflows/e2e-autenticado.yml) | push na main e workflow_dispatch (nunca em PR: o secret de usuario de teste nao pode ser lido por fork) | o RBAC autenticado passa por papel (admin, viewer), o shell mobile responde nos viewports de celular e nao ha erro de console | o job fica vermelho; sem E2E_<PAPEL>_EMAIL/PASSWORD o passo de credenciais falha em vez de dar verde falso | o autor do push pelo run vermelho na main; o dono, pelo run vermelho em main | — | — |
| Inventário do estado real (semanal) | [`inventario-estado-semanal.yml`](../../.github/workflows/inventario-estado-semanal.yml) | agendado (seg 09:37 UTC) e dispatch | inventario/estado (rotas, edges e, com token, banco) regerado do codigo e do banco oficial | o job fica vermelho e o inventario nao e atualizado | PR automation/inventario-estado com o inventario novo | — | — |
| Migrations pendentes (aviso no merge) | [`migrations-pendentes.yml`](../../.github/workflows/migrations-pendentes.yml) | push na main e execucao manual | compara supabase/migrations/ com o ledger de producao e lista o que nao foi aplicado | o nome da migration pendente aparece no resumo do run e no issue fixo; o job nao aplica DDL | o dono, pelo issue fixo e pela anotacao no run | — | — |

## Detalhe

### Apply Migrations (manual) (`apply-migrations.yml`)

- **Gatilho:** dispatch manual, com o token do Supabase que a CI nao tem (o apply de DDL em producao e decisao do dono)
- **O que prova:** cada arquivo de supabase/migrations/ listado foi aplicado em requisicao propria e registrado no ledger supabase_migrations.schema_migrations
- **Quando falha:** o apply para naquele arquivo e a etapa fica vermelha com o erro da Management API no log; os anteriores ja registrados permanecem
- **Quem é avisado:** o dono, pelo proprio run vermelho do dispatch

### CI/CD (`ci.yml`)

- **Gatilho:** push em main/develop e pull request para main
- **O que prova:** tipagem, testes, build, seguranca, contrato das edges, guarda de AGENTS.md/docs/agentes e as suites SQL de geo passam; na main roda tambem o teste de I/O das edges e o deploy
- **Quando falha:** o job fica vermelho e o required check da PR bloqueia o merge enquanto nao ficar verde
- **Quem é avisado:** o autor do push pelo PR e pelo e-mail do GitHub Actions; o dono, pelo run vermelho em main

### Contexto para agentes de IA (10 min) (`contexto.yml`)

- **Gatilho:** push em main que toque código, banco, scripts das automações, e2e ou docs/contexto/regras/manual/; a cada hora (minuto 3); dispatch
- **O que prova:** branch contexto com docs/contexto/{codigo,supabase,regras}/ regerados das três fontes de verdade (código em main, banco oficial iecgydonctmabiijadsf, código+migrations+manual/) e docs/contexto/00-INDEX.md montado a partir dos manifests
- **Quando falha:** falha fatal de produtor reprova o workflow; fontes com artefato publicam e as demais mantêm a última versão; erro de download impede a publicação
- **Quem é avisado:** ninguém (a branch contexto é a prova; errors.md em supabase/ e 11-GLOSSARIO-E-LACUNAS.md em regras/ listam seções com falha e lacunas)

### Deploy Edge Functions (`deploy-edges.yml`)

- **Gatilho:** push em main que mexa em supabase/functions/** ou no config.toml; dispatch manual
- **O que prova:** cada edge alterada foi publicada no projeto iecgydonctmabiijadsf com o SUPABASE_ACCESS_TOKEN de secret e respondeu ao health check
- **Quando falha:** a publicacao para na function que falhou e o run fica vermelho; as ja publicadas permanecem no ar
- **Quem é avisado:** o autor do push pelo run vermelho em main — o token do Supabase nunca aparece no log

### E2E autenticado por papel (`e2e-autenticado.yml`)

- **Gatilho:** push na main e workflow_dispatch (nunca em PR: o secret de usuario de teste nao pode ser lido por fork)
- **O que prova:** o RBAC autenticado passa por papel (admin, viewer), o shell mobile responde nos viewports de celular e nao ha erro de console
- **Quando falha:** o job fica vermelho; sem E2E_<PAPEL>_EMAIL/PASSWORD o passo de credenciais falha em vez de dar verde falso
- **Quem é avisado:** o autor do push pelo run vermelho na main; o dono, pelo run vermelho em main

### Inventário do estado real (semanal) (`inventario-estado-semanal.yml`)

- **Gatilho:** agendado (seg 09:37 UTC) e dispatch
- **O que prova:** inventario/estado (rotas, edges e, com token, banco) regerado do codigo e do banco oficial
- **Quando falha:** o job fica vermelho e o inventario nao e atualizado
- **Quem é avisado:** PR automation/inventario-estado com o inventario novo

### Migrations pendentes (aviso no merge) (`migrations-pendentes.yml`)

- **Gatilho:** push na main e execucao manual
- **O que prova:** compara supabase/migrations/ com o ledger de producao e lista o que nao foi aplicado
- **Quando falha:** o nome da migration pendente aparece no resumo do run e no issue fixo; o job nao aplica DDL
- **Quem é avisado:** o dono, pelo issue fixo e pela anotacao no run

## O que NÃO é bug

> Comportamentos que parecem erros mas são design intencional.
> Cada item vem do bloco `# nao-e-bug:` do YAML do workflow.

| Workflow | Situação | Por quê não é bug |
|---|---|---|
| [`contexto.yml`](../../.github/workflows/contexto.yml) | **sem-commit** | "nada mudou" no publicar significa que nenhuma das três fontes mudou desde a última publicação |
| [`contexto.yml`](../../.github/workflows/contexto.yml) | **metricas** | métricas/manifests do banco aguardam 60 min desde a coleta publicada; commits de código não reiniciam o prazo; data ausente/inválida/futura e mudanças de saúde/estado do índice publicam sem espera |
| [`contexto.yml`](../../.github/workflows/contexto.yml) | **banco-pulado** | sem o secret SUPABASE_DB_URL o job do banco sai verde com aviso (só roda a suíte offline) e a pasta supabase/ fica como estava |
| [`contexto.yml`](../../.github/workflows/contexto.yml) | **codigo-pulado** | enquanto scripts/ai-context/gerar.mjs não existir neste repo o job de código sai verde com aviso e a pasta codigo/ fica como estava |
