# P-17 · 8 migrations das PRs #846/#847/#849/#854 — resolvido (2 colisões de versão)

**Status:** CONCLUÍDO (2026-12-11) — as 8 migrations entraram na `main` (via #882, #884, #885,
#886 e #887, com as versões renumeradas) e **7 das 8 constam no ledger de produção**; a do MFA foi
aposentada para `_superseded/` porque o objeto já existia com outro nome.
**Medido em:** 2026-12-09 (problema), contra `main` em `7ec7a52`; reconferido em 2026-12-11.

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

| # | versão | arquivo | PR | linhas | sha256 do conteúdo | versão final na `main` / no ledger? |
|---|---|---|---|---|---|---|
| 1 | `20261129170000` | `job_queue_leitura_manager.sql` | #849 | 19 | `30ce554927b83f401c7b9b30aa37a0252b1a4cd04655ebe514295a2c695da583` | `20261129170000` — **sim** |
| 2 | `20261201160000` | `driver_approval_queue_single_pending.sql` | #849 | 19 | `d61f3413e13e5a1db283f0c110006ff5c28ded937811e8053f46a1952c1cc14b` | `20261201160000` — **sim** |
| 3 | `20261201170000` | `order_approach_range_check.sql` | #849 | 29 | `ee28f9ccc8042552107cfa84ec6183bbdcf98f72e15c68bdecc70b6a5bb3be26` | `20261201170000` — **sim** |
| 4 | `20261207120000` | `mfa_auditoria_corrigida.sql` | #849 | 46 | `83821aa9deba5bc77af6d28c5bbb4702a356b98859a3abcc0af5618db9d5b67e` | `_superseded/` — aposentada |
| 5 | `20261217090000` | `user_preferences.sql` | #846 | 61 | `cb60cac8980c1bf495d5c5b6081d7dd41c5fa1767452f5f05e0590268dc840f4` | `20261219090000` — **sim** |
| 6 | `20261217090100` | `runtime_error_upsert_rpc.sql` (renumerada de `20261217090000`) | #847 | 72 | `13df634501df6ea8e02f39327176d0bd15b48c3b3c63b7d20a6d6986a4b0ceb6` | `20261219091000` — **sim** |
| 7 | `20261218090000` | `login_lockout_sem_sessao.sql` | #847 | 87 | `be04d9905670b2f914b7b2521e0e289fcd54a25c6bc15edcbc589446f8f80899` | `20261219092000` — **sim** |
| 8 | `20261218090100` | `web_vitals.sql` (renumerada de `20261218090000`) | #854 | 122 | `b24524ce276555f120bd3fce9c065512ecffc5c3d63178262d1d2ec72fa414c1` | `20261219093000` — **sim** |

As 8 passam o ritual anti-colisão em dry-run (`exit 0` em cada uma):

```
node scripts/db-audit/register-migration.mjs supabase/migrations/<arquivo>.sql   # exit 0, 8/8
```

## Como foi resolvido (2026-12-11)

O apply do dono não foi necessário com as versões originais: as 4 PRs fechadas foram **resgatadas
por PRs novas**, que trouxeram as mesmas migrations já renumeradas contra a `main` daquele momento.

| PR de resgate | conteúdo |
|---|---|
| #882 | integra a #844 (contrato `?contract=schema`) e a #881 (título por rota) |
| #884 | 3 migrations de PRs fechadas; aposenta a do MFA em `_superseded/` |
| #885 | port da #847 — upsert de erro e lockout de login válidos no servidor |
| #886 | port da #846 — preferências do usuário (etapa 154) |
| #887 | port da #854 — web vitals de produção (etapa 100) |
| #921/#922 | migrations novas (crons de Bitrix24 e reconciliação Lalamove) |

Conferido em 2026-12-11 contra a produção (`supabase_migrations.schema_migrations`) e contra
`supabase/migrations-ledger.txt` na `main` (256 linhas): as 7 versões vivas estão nos dois lados.
Nenhuma migration do repo ficou fora da produção — os únicos arquivos sem registro são os de
`_superseded/`, por definição.

Resta **uma** migration fora do ledger, e ela é de uma PR ainda aberta (não deste item):

- `20261219093100_cron_web_vitals_retencao.sql` — PR #907, agenda a retenção de `web_vitals`.
