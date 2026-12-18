# Pendências do dono — Lalamove V2

Decisões que só o dono pode tomar (regra 8 do Fluxo Git: DDL/migration em produção,
segredos, CI/workflows). Lista viva, levantada em 22/11/2026. Ao decidir uma, apague
a linha daqui — a decisão fica registrada no merge/fechamento da própria PR.

## PRs abertas aguardando decisão

Nenhuma. As três PRs que estavam nesta lista foram mergeadas na `main` (conferido em
29/11/2026 pelo estado real de cada PR no GitHub, não pelo número):

| PR | O que era | Por que era regra 8 | Como ficou |
| --- | --- | --- | --- |
| [#226](https://github.com/adm01-debug/Lalamove_V2/pull/226) | `next_stop_index` que nunca avançava (motorista seguia medido contra a parada de coleta mesmo após buscar o pedido), alerta `ETA_DELAY` para atraso e destinatário do aviso de coleta quando só havia fornecedor cadastrado (chegava `to: null`). 12 cenários / 30 asserções em Postgres 16 descartável. | Migration `20261122131000_geo_eta_delay.sql` reescreve `geo_evaluate_tracking` em produção | **mergeada** |
| [#267](https://github.com/adm01-debug/Lalamove_V2/pull/267) | Aviso de "motorista chegando na coleta" passou a sair também no canal interno (Slack) da logística, não só no WhatsApp do fornecedor. | Migration `20261124120000_internal_alert_channels.sql` | **mergeada** |
| [#268](https://github.com/adm01-debug/Lalamove_V2/pull/268) | Duas migrations nasceram com o mesmo timestamp `20261123190000` (PRs #217 e #246) e quebravam o `apply-migrations` com `duplicate migration version`. Renomeia um arquivo para `...190002`, sem mudança de conteúdo. | Rename de arquivo de migration | **mergeada** — `ls supabase/migrations \| grep 1900` mostra 190000, 190001, 190002, cada um único |

Não reabrir nem reaplicar nenhum dos três: qualquer repetição dessas mudanças conflita com trabalho que já está na `main`. As PRs que hoje aguardam decisão do dono estão nas PRs abertas do repositório — não duplicar aqui.

## Tabelas de migration sem correspondência em produção

A PR #226 encontrou, ao investigar outra coisa, 3 migrations no repo que criam tabelas
que **não existem hoje em produção**: `cache_refresh_log`, `entity_versions`,
`job_queue_processing_log`. Mesma categoria do achado sobre `audit_log`, já resolvido na PR #152 —
ver `docs/agentes/banco.md`.

> **Resolvido em 2026-12-17 (item 828), conferido no banco de produção e no código:**
>
> | Tabela | Em produção | Usada pelo código | Conclusão |
> |---|---|---|---|
> | `cache_refresh_log` | **existe**, 1.869 linhas | sim (`useCacheViews.ts:103`, tela de cache) | nada a fazer |
> | `job_queue_processing_log` | **existe**, 11.268 linhas | sim (`useJobQueue.ts`, cron de limpeza) | nada a fazer |
> | `entity_versions` | **não existe** | nenhum `.from()` no repo | artefato de versão anterior; a migration fica como história do schema |
>
> Não há decisão pendente aqui: duas já existem e são usadas, a terceira não é usada por nada.
