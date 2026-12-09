# P-17 · 8 migrations das PRs #846/#847/#849/#854 pendentes em produção (2 colisões de versão resolvidas)

**Status:** AGUARDANDO HUMANO — o DDL em produção é decisão do dono (regra 7.8). As colisões de
versão **já estão resolvidas** nesta branch de integração; o que falta é só o apply.
**Medido em:** 2026-12-09, contra `main` em `7ec7a52` e os heads reais das 4 PRs.

## Problema medido

As 4 PRs abertas reprovavam o required check **"Migrations da PR ja estao em producao"**
(`.github/workflows/ci.yml`, job `migrations-gate`). Anotações reais dos check-runs:

| PR | check-run | anotação do gate |
|---|---|---|
| #846 | 147896898159 | `1 migration(oes) sem registro no ledger de producao: 20261217090000_user_preferences.sql` |
| #847 | 147725040498 | `2 migration(oes) ...: 20261217090000_runtime_error_upsert_rpc.sql 20261218090000_login_lockout_sem_sessao.sql` |
| #849 | 147508618749 | `4 migration(oes) ...: 20261129170000_job_queue_leitura_manager.sql 20261201160000_driver_approval_queue_single_pending.sql 20261201170000_order_approach_range_check.sql 20261207120000_mfa_auditoria_corrigida.sql` |
| #854 | 147725102395 | `1 migration(oes) ...: 20261218090000_web_vitals.sql` |

`supabase/migrations-ledger.txt` na `main` tem **249 linhas** e a última versão é
`20261216090000`. Nenhuma das 8 versões consta nele (`grep -cx` = 0 para cada uma) — ou seja, o
gate está **certo**: as 8 migrations nunca foram aplicadas em produção.

Além disso, as PRs traziam **dois pares de versão colidente**, porque cada branch escolheu o
timestamp sem ver a outra:

| versão | arquivo | PR | PR criada em |
|---|---|---|---|
| `20261217090000` | `user_preferences` | #846 | 2026-12-08T13:07:50Z |
| `20261217090000` | `runtime_error_upsert_rpc` | #847 | 2026-12-08T13:21:24Z (chegou depois) |
| `20261218090000` | `login_lockout_sem_sessao` | #847 | 2026-12-08T13:21:24Z |
| `20261218090000` | `web_vitals` | #854 | 2026-12-08T17:48:46Z (chegou depois) |

Num merge ingênuo das 4 PRs o auditor derruba na hora:

```
$ MIGRATIONS_DIR=<fixture com os 4 arquivos originais> node scripts/db-audit/check-migration-drift.mjs
FALHA: migrations locais invalidas:
  versao duplicada 20261217090000: 20261217090000_runtime_error_upsert_rpc.sql, 20261217090000_user_preferences.sql
  versao duplicada 20261218090000: 20261218090000_login_lockout_sem_sessao.sql, 20261218090000_web_vitals.sql
exit 1
```

## O que foi feito nesta branch

Renumerada só a migration da PR que **chegou depois**, para um timestamp livre do mesmo dia
(nenhuma das duas versões renumeradas está no ledger; nenhum arquivo foi apagado; conteúdo
preservado byte a byte — só o prefixo de versão mudou):

- `20261217090000_runtime_error_upsert_rpc.sql` (#847) → **`20261217090100_runtime_error_upsert_rpc.sql`**
- `20261218090000_web_vitals.sql` (#854) → **`20261218090100_web_vitals.sql`**

Os deslocamentos de 1 minuto mantêm a ordem relativa original das 8.

## Recibo das 8 migrations (sha256 = o blob do head da PR, idêntico ao do disco)

Ordem de aplicação = esta ordem (crescente por versão).

| # | versão | arquivo | PR | linhas | sha256 do conteúdo | no ledger de produção? |
|---|---|---|---|---|---|---|
| 1 | `20261129170000` | `job_queue_leitura_manager.sql` | #849 | 19 | `30ce554927b83f401c7b9b30aa37a0252b1a4cd04655ebe514295a2c695da583` | **não** |
| 2 | `20261201160000` | `driver_approval_queue_single_pending.sql` | #849 | 19 | `d61f3413e13e5a1db283f0c110006ff5c28ded937811e8053f46a1952c1cc14b` | **não** |
| 3 | `20261201170000` | `order_approach_range_check.sql` | #849 | 29 | `ee28f9ccc8042552107cfa84ec6183bbdcf98f72e15c68bdecc70b6a5bb3be26` | **não** |
| 4 | `20261207120000` | `mfa_auditoria_corrigida.sql` | #849 | 46 | `83821aa9deba5bc77af6d28c5bbb4702a356b98859a3abcc0af5618db9d5b67e` | **não** |
| 5 | `20261217090000` | `user_preferences.sql` | #846 | 61 | `cb60cac8980c1bf495d5c5b6081d7dd41c5fa1767452f5f05e0590268dc840f4` | **não** |
| 6 | `20261217090100` | `runtime_error_upsert_rpc.sql` (renumerada de `20261217090000`) | #847 | 72 | `13df634501df6ea8e02f39327176d0bd15b48c3b3c63b7d20a6d6986a4b0ceb6` | **não** |
| 7 | `20261218090000` | `login_lockout_sem_sessao.sql` | #847 | 87 | `be04d9905670b2f914b7b2521e0e289fcd54a25c6bc15edcbc589446f8f80899` | **não** |
| 8 | `20261218090100` | `web_vitals.sql` (renumerada de `20261218090000`) | #854 | 122 | `b24524ce276555f120bd3fce9c065512ecffc5c3d63178262d1d2ec72fa414c1` | **não** |

As 8 passam o ritual anti-colisão em dry-run (`exit 0` em cada uma):

```
node scripts/db-audit/register-migration.mjs supabase/migrations/<arquivo>.sql   # exit 0, 8/8
```

## Ação do dono (regra 7.8 — não aplicar DDL em produção por agente)

1. **Actions → Apply Migrations (manual)**, campo `files` com exatamente esta linha:

```
20261129170000_job_queue_leitura_manager.sql,20261201160000_driver_approval_queue_single_pending.sql,20261201170000_order_approach_range_check.sql,20261207120000_mfa_auditoria_corrigida.sql,20261217090000_user_preferences.sql,20261217090100_runtime_error_upsert_rpc.sql,20261218090000_login_lockout_sem_sessao.sql,20261218090100_web_vitals.sql
```

2. Depois do apply, `migrations-pendentes.yml` (push na `main`) regrava
   `supabase/migrations-ledger.txt` a partir de `supabase_migrations.schema_migrations`: o arquivo
   passa de 249 para 257 linhas e o `migrations-gate` fica verde sozinho.

## Por que o ledger NÃO foi editado à mão aqui

`supabase/migrations-ledger.txt` é **espelho da produção**, não lista de desejos:

- `ci.yml` (job `migrations-gate`) diz, sobre o ledger ausente: *"sem ele o gate nao consegue
  comparar com a producao e nao pode passar em falso"*. Escrever as 8 versões lá sem o apply é
  exatamente o passe em falso: o check ficaria verde com o schema velho em produção — o defeito
  que a etapa 111 (M-032) criou o gate para impedir.
- O passo *"Versionar o ledger de producao"* de `migrations-pendentes.yml` regenera o arquivo a
  partir da Management API a cada push na `main` que toque `supabase/migrations/**` e commita a
  diferença: linha escrita à mão seria revertida no push seguinte.

Por isso o gate do ledger **continua em exit 1 nesta branch** (8 pendentes, medido) e só vira
verde depois do apply do dono. O que esta branch resolve é a colisão de versão, que travaria o
apply independentemente.
