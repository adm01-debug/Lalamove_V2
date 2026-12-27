# Workflows de CI — o que cada um faz

> **Gerado por `scripts/ci/render-workflow-docs.mjs`.** Não edite à mão: o
> `--check` falha se este arquivo divergir do bloco `# docs:` de cada workflow.
> Para mudar o que está aqui, mude o bloco no YAML.

**13 workflows.**

| Workflow | Arquivo | Gatilho | O que prova | Quando falha | Quem é avisado | Custo/sem (min) | Falha (7 d) |
|---|---|---|---|---|---|---|---|
| Apply Migrations (manual) | [`apply-migrations.yml`](../../.github/workflows/apply-migrations.yml) | dispatch manual, com o token do Supabase que a CI nao tem (o apply de DDL em producao e decisao do dono) | cada arquivo de supabase/migrations/ listado foi aplicado em requisicao propria e registrado no ledger supabase_migrations.schema_migrations | o apply para naquele arquivo e a etapa fica vermelha com o erro da Management API no log; os anteriores ja registrados permanecem | o dono, pelo proprio run vermelho do dispatch | — | — |
| Avisa falha de workflow | [`avisa-falha.yml`](../../.github/workflows/avisa-falha.yml) | fim de um run na main de CI/CD, deploy de edges, migrations (aplicar e pendentes), backup, restore drill, E2E autenticado ou contexto | cada um desses workflows que falhou na main tem uma issue com label alerta-ci aberta ate os jobs que falharam rodarem de novo e passarem | o run fica vermelho e a issue nao e aberta, comentada ou fechada; o workflow vigiado nao e afetado | o dono, por mencao na issue alerta-ci, que fecha sozinha quando os jobs que falharam voltam a passar | — | — |
| Backup diario do banco | [`backup-diario.yml`](../../.github/workflows/backup-diario.yml) | agendado (diario 05:17 UTC) e dispatch | pg_dump de public e gerado, comprimido e verificado (gzip integro, tabelas centrais presentes) e publicado como artefato backup-banco | o job fica vermelho e o dump invalido e descartado — nenhum artefato e publicado | o resumo do run; no dispatch manual a falta do secret derruba o job | — | — |
| CI/CD | [`ci.yml`](../../.github/workflows/ci.yml) | push em main/develop e pull request para main | tipagem, testes, build, seguranca, contrato das edges, guarda de AGENTS.md/docs/agentes e as suites SQL de geo passam; na main roda tambem o teste de I/O das edges (o deploy de verdade sai pelo deploy-edges.yml e pelo Vercel/Lovable) | o job fica vermelho e o required check da PR bloqueia o merge enquanto nao ficar verde | o autor do push pelo PR e pelo e-mail do GitHub Actions; o dono, pelo run vermelho em main | — | — |
| Contexto para agentes de IA (diário) | [`contexto.yml`](../../.github/workflows/contexto.yml) | push em main que toque código, banco, scripts das automações, e2e ou docs/contexto/regras/manual/; 1x/dia às 06:03 UTC; dispatch | branch contexto com docs/contexto/{codigo,supabase,regras}/ regerados das três fontes de verdade (código em main, banco oficial iecgydonctmabiijadsf, código+migrations+manual/) e um índice (00-INDEX.md) montado a partir dos manifests | falha fatal de produtor reprova o workflow; fontes com artefato publicam e as demais mantêm a última versão; erro de download impede a publicação | ninguém (a branch contexto é a prova; errors.md em supabase/ e 11-GLOSSARIO-E-LACUNAS.md em regras/ listam seções com falha e lacunas) | — | — |
| Deploy Edge Functions | [`deploy-edges.yml`](../../.github/workflows/deploy-edges.yml) | push em main que mexa em supabase/functions/** ou no config.toml; dispatch manual | cada edge afetada desde o ultimo run verde (pasta, import de _shared ou de outra edge, bloco do config.toml) foi publicada no projeto iecgydonctmabiijadsf e respondeu ao health check por OPTIONS (preflight CORS, que nao chama provedor pago nem grava nada) | se a publicacao falhar, as edges afetadas sao republicadas a partir do ultimo SHA verde; se o health check falhar, so as que respondiam antes do deploy e pararam de responder; o run fica vermelho. Function nova segue como foi publicada; edge que ja nao respondia antes vira aviso no run | o autor do push pelo run vermelho em main — o token do Supabase nunca aparece no log | — | — |
| E2E autenticado por papel | [`e2e-autenticado.yml`](../../.github/workflows/e2e-autenticado.yml) | push em main e dispatch manual — roda onde secret privilegiado é permitido | o RBAC autenticado funciona por papel (admin, manager, operator e viewer); sem as credenciais E2E_* o passo de conferência falha, nunca passa em falso | o run fica vermelho; verde aqui significa que a suíte autenticada rodou de fato | o autor do push em main pelo run vermelho | — | — |
| Grafo do Graphify (diario) | [`graphify-diario.yml`](../../.github/workflows/graphify-diario.yml) | agendado (todo dia 06:17 UTC) e dispatch manual | graphify-out/GRAPH_REPORT.md e graphify-out/manifest.json regerados do codigo da main (graphify update, so AST, sem IA) | o job fica vermelho e o grafo guardado na main nao e atualizado | PR automation/graphify com o grafo novo (auto-merge quando a CI passar) | — | — |
| Inventário do estado real (semanal) | [`inventario-estado-semanal.yml`](../../.github/workflows/inventario-estado-semanal.yml) | agendado (seg 09:37 UTC) e dispatch | inventario/estado (rotas, edges e, com token, banco) regerado do codigo e do banco oficial | o job fica vermelho e o inventario nao e atualizado | PR automation/inventario-estado com o inventario novo | — | — |
| KPI do GitHub Actions (semanal) | [`kpi-actions.yml`](../../.github/workflows/kpi-actions.yml) | agendado (segunda 08:23 UTC) e dispatch manual | KPI de uso do GitHub Actions dos ultimos 7 dias (runs, cancelados, falhas, minutos e 5 jobs mais lentos) publicado no resumo e na issue rotativa [kpi-actions] | o job fica vermelho com o erro da API do GitHub; nenhum arquivo do repositorio e alterado | o dono, pelo run vermelho e pela issue [kpi-actions] atualizada | — | — |
| Migrations pendentes (aviso no merge) | [`migrations-pendentes.yml`](../../.github/workflows/migrations-pendentes.yml) | push na main e execucao manual | compara supabase/migrations/ com o ledger de producao e lista o que nao foi aplicado | o nome da migration pendente aparece no resumo do run e no issue fixo; o job nao aplica DDL | o dono, pelo issue fixo e pela anotacao no run | — | — |
| Replay das migrations | [`replay-migrations.yml`](../../.github/workflows/replay-migrations.yml) | pull request para main que toca supabase/migrations, scripts/db ou este workflow | a cadeia inteira de migrations remonta um Postgres 17 vazio (stubs do Supabase), com as quebras conhecidas listadas em scripts/db/replay-excecoes | o job fica vermelho e nomeia a migration; NAO e required check, entao nao bloqueia o merge sozinho | o autor do PR, pelo check vermelho | — | — |
| Restore drill mensal | [`restore-drill.yml`](../../.github/workflows/restore-drill.yml) | agendado (dia 1 de cada mes, 05:47 UTC) e dispatch | o ultimo artefato backup-banco volta: restaura num Postgres descartavel e a contagem de linhas de cada tabela bate com a que o dump declara | o job fica vermelho, nomeando a tabela cuja contagem divergiu ou o erro de restore que nao e de ambiente | o resumo do run | — | — |

## Detalhe

### Apply Migrations (manual) (`apply-migrations.yml`)

- **Gatilho:** dispatch manual, com o token do Supabase que a CI nao tem (o apply de DDL em producao e decisao do dono)
- **O que prova:** cada arquivo de supabase/migrations/ listado foi aplicado em requisicao propria e registrado no ledger supabase_migrations.schema_migrations
- **Quando falha:** o apply para naquele arquivo e a etapa fica vermelha com o erro da Management API no log; os anteriores ja registrados permanecem
- **Quem é avisado:** o dono, pelo proprio run vermelho do dispatch

### Avisa falha de workflow (`avisa-falha.yml`)

- **Gatilho:** fim de um run na main de CI/CD, deploy de edges, migrations (aplicar e pendentes), backup, restore drill, E2E autenticado ou contexto
- **O que prova:** cada um desses workflows que falhou na main tem uma issue com label alerta-ci aberta ate os jobs que falharam rodarem de novo e passarem
- **Quando falha:** o run fica vermelho e a issue nao e aberta, comentada ou fechada; o workflow vigiado nao e afetado
- **Quem é avisado:** o dono, por mencao na issue alerta-ci, que fecha sozinha quando os jobs que falharam voltam a passar

### Backup diario do banco (`backup-diario.yml`)

- **Gatilho:** agendado (diario 05:17 UTC) e dispatch
- **O que prova:** pg_dump de public e gerado, comprimido e verificado (gzip integro, tabelas centrais presentes) e publicado como artefato backup-banco
- **Quando falha:** o job fica vermelho e o dump invalido e descartado — nenhum artefato e publicado
- **Quem é avisado:** o resumo do run; no dispatch manual a falta do secret derruba o job

### CI/CD (`ci.yml`)

- **Gatilho:** push em main/develop e pull request para main
- **O que prova:** tipagem, testes, build, seguranca, contrato das edges, guarda de AGENTS.md/docs/agentes e as suites SQL de geo passam; na main roda tambem o teste de I/O das edges (o deploy de verdade sai pelo deploy-edges.yml e pelo Vercel/Lovable)
- **Quando falha:** o job fica vermelho e o required check da PR bloqueia o merge enquanto nao ficar verde
- **Quem é avisado:** o autor do push pelo PR e pelo e-mail do GitHub Actions; o dono, pelo run vermelho em main

### Contexto para agentes de IA (diário) (`contexto.yml`)

- **Gatilho:** push em main que toque código, banco, scripts das automações, e2e ou docs/contexto/regras/manual/; 1x/dia às 06:03 UTC; dispatch
- **O que prova:** branch contexto com docs/contexto/{codigo,supabase,regras}/ regerados das três fontes de verdade (código em main, banco oficial iecgydonctmabiijadsf, código+migrations+manual/) e um índice (00-INDEX.md) montado a partir dos manifests
- **Quando falha:** falha fatal de produtor reprova o workflow; fontes com artefato publicam e as demais mantêm a última versão; erro de download impede a publicação
- **Quem é avisado:** ninguém (a branch contexto é a prova; errors.md em supabase/ e 11-GLOSSARIO-E-LACUNAS.md em regras/ listam seções com falha e lacunas)

### Deploy Edge Functions (`deploy-edges.yml`)

- **Gatilho:** push em main que mexa em supabase/functions/** ou no config.toml; dispatch manual
- **O que prova:** cada edge afetada desde o ultimo run verde (pasta, import de _shared ou de outra edge, bloco do config.toml) foi publicada no projeto iecgydonctmabiijadsf e respondeu ao health check por OPTIONS (preflight CORS, que nao chama provedor pago nem grava nada)
- **Quando falha:** se a publicacao falhar, as edges afetadas sao republicadas a partir do ultimo SHA verde; se o health check falhar, so as que respondiam antes do deploy e pararam de responder; o run fica vermelho. Function nova segue como foi publicada; edge que ja nao respondia antes vira aviso no run
- **Quem é avisado:** o autor do push pelo run vermelho em main — o token do Supabase nunca aparece no log

### E2E autenticado por papel (`e2e-autenticado.yml`)

- **Gatilho:** push em main e dispatch manual — roda onde secret privilegiado é permitido
- **O que prova:** o RBAC autenticado funciona por papel (admin, manager, operator e viewer); sem as credenciais E2E_* o passo de conferência falha, nunca passa em falso
- **Quando falha:** o run fica vermelho; verde aqui significa que a suíte autenticada rodou de fato
- **Quem é avisado:** o autor do push em main pelo run vermelho

### Grafo do Graphify (diario) (`graphify-diario.yml`)

- **Gatilho:** agendado (todo dia 06:17 UTC) e dispatch manual
- **O que prova:** graphify-out/GRAPH_REPORT.md e graphify-out/manifest.json regerados do codigo da main (graphify update, so AST, sem IA)
- **Quando falha:** o job fica vermelho e o grafo guardado na main nao e atualizado
- **Quem é avisado:** PR automation/graphify com o grafo novo (auto-merge quando a CI passar)

### Inventário do estado real (semanal) (`inventario-estado-semanal.yml`)

- **Gatilho:** agendado (seg 09:37 UTC) e dispatch
- **O que prova:** inventario/estado (rotas, edges e, com token, banco) regerado do codigo e do banco oficial
- **Quando falha:** o job fica vermelho e o inventario nao e atualizado
- **Quem é avisado:** PR automation/inventario-estado com o inventario novo

### KPI do GitHub Actions (semanal) (`kpi-actions.yml`)

- **Gatilho:** agendado (segunda 08:23 UTC) e dispatch manual
- **O que prova:** KPI de uso do GitHub Actions dos ultimos 7 dias (runs, cancelados, falhas, minutos e 5 jobs mais lentos) publicado no resumo e na issue rotativa [kpi-actions]
- **Quando falha:** o job fica vermelho com o erro da API do GitHub; nenhum arquivo do repositorio e alterado
- **Quem é avisado:** o dono, pelo run vermelho e pela issue [kpi-actions] atualizada

### Migrations pendentes (aviso no merge) (`migrations-pendentes.yml`)

- **Gatilho:** push na main e execucao manual
- **O que prova:** compara supabase/migrations/ com o ledger de producao e lista o que nao foi aplicado
- **Quando falha:** o nome da migration pendente aparece no resumo do run e no issue fixo; o job nao aplica DDL
- **Quem é avisado:** o dono, pelo issue fixo e pela anotacao no run

### Replay das migrations (`replay-migrations.yml`)

- **Gatilho:** pull request para main que toca supabase/migrations, scripts/db ou este workflow
- **O que prova:** a cadeia inteira de migrations remonta um Postgres 17 vazio (stubs do Supabase), com as quebras conhecidas listadas em scripts/db/replay-excecoes
- **Quando falha:** o job fica vermelho e nomeia a migration; NAO e required check, entao nao bloqueia o merge sozinho
- **Quem é avisado:** o autor do PR, pelo check vermelho

### Restore drill mensal (`restore-drill.yml`)

- **Gatilho:** agendado (dia 1 de cada mes, 05:47 UTC) e dispatch
- **O que prova:** o ultimo artefato backup-banco volta: restaura num Postgres descartavel e a contagem de linhas de cada tabela bate com a que o dump declara
- **Quando falha:** o job fica vermelho, nomeando a tabela cuja contagem divergiu ou o erro de restore que nao e de ambiente
- **Quem é avisado:** o resumo do run

## O que NÃO é bug

> Comportamentos que parecem erros mas são design intencional.
> Cada item vem do bloco `# nao-e-bug:` do YAML do workflow.

| Workflow | Situação | Por quê não é bug |
|---|---|---|
| [`avisa-falha.yml`](../../.github/workflows/avisa-falha.yml) | **cancelado-ignorado** | run pulado, ou cancelado por concorrencia ou a mao, nao abre nem fecha issue; vale o ultimo que passou, falhou ou estourou timeout-minutes |
| [`avisa-falha.yml`](../../.github/workflows/avisa-falha.yml) | **verde-e-aberta** | run verde nao fecha a issue enquanto um job que falhou for pulado nele, nem dry run do Apply Migrations |
| [`backup-diario.yml`](../../.github/workflows/backup-diario.yml) | **sem-secret-verde** | sem SUPABASE_DB_URL o job sai verde com aviso, para a falta do secret nao pintar 30 runs vermelhos por mes |
| [`backup-diario.yml`](../../.github/workflows/backup-diario.yml) | **auth-e-storage** | o dump cobre so public; usuarios e arquivos voltam pelo backup nativo do Supabase |
| [`contexto.yml`](../../.github/workflows/contexto.yml) | **sem-commit** | "nada mudou" no publicar significa que nenhuma das três fontes mudou desde a última publicação |
| [`contexto.yml`](../../.github/workflows/contexto.yml) | **metricas** | métricas/manifests do banco aguardam 60 min desde a coleta publicada; commits de código não reiniciam o prazo; data ausente/inválida/futura e mudanças de saúde/estado do índice publicam sem espera |
| [`contexto.yml`](../../.github/workflows/contexto.yml) | **banco-pulado** | sem o secret SUPABASE_DB_URL o job do banco sai verde com aviso (só roda a suíte offline) e a pasta supabase/ fica como estava |
| [`contexto.yml`](../../.github/workflows/contexto.yml) | **codigo-pulado** | enquanto scripts/ai-context/gerar.mjs não existir neste repo o job de código sai verde com aviso e a pasta codigo/ fica como estava |
| [`restore-drill.yml`](../../.github/workflows/restore-drill.yml) | **sem-artefato** | sem artefato backup-banco no mes o drill sai verde com aviso (o backup diario nao rodou por falta do secret) |
| [`restore-drill.yml`](../../.github/workflows/restore-drill.yml) | **erros-de-ambiente** | falhas de pg_cron, pgtap, schema cron e bootstrap do public sao esperadas no runner e contadas, nao reprovam |
