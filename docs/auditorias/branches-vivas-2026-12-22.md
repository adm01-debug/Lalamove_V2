# Branchs de trabalho: 45 vivas, nenhuma perdida

Levantamento feito em 22/12/2026 sobre `adm01-debug/Lalamove_V2`, comparando **conteúdo**, não nome de branch nem histórico (squash engana). Base: `main` em `8dcf11a5`.

## Veredito por branch

Já incorporadas, conteúdo presente na `main` (byte a byte, arquivo idêntico ou ancestral) — **podem ser apagadas**:
- `chore-fecha-21-35`, `chore-fecha-ja-resolvidos`, `fix-mvs-replay-241218-0230`, `fix-scroll-restauracao`, `fix-titulo-secao`, `fix-favoritos-validos` — itens do `itens.csv` fechados por commits já mergeados.
- `feat-paginas-pageheader` (#1054), `feat-skeleton-por-rota` (#1445), `chore-fecha-133` (#1443) — o commit da branch é ancestral do commit de squash na main.
- `fix-breadcrumb-favoritos` (#618): `breadcrumb-config.ts` na main tem 13 menções a favoritos/recentes contra 12 na branch — o item já foi resolvido e ampliado.
- `fix-titulo-duplicado` (#487): o conteúdo foi absorvido pela quebra dos arquivos gigantes (`#798`).

**Trabalho real não incorporado — precisa de PR ou apply:**
| branch | o que tem | situação |
|---|---|---|
| `feat-683-flag-nav-v2` + `feat-nav-migrations-no-ledger` | flag `nav-v2`, `NavV2Provider`, migrations `20261218203000`/`20261219150100` | código ausente da main, migrations **ausentes de produção** |
| `feat-661-telemetria-navegacao` | task_start/task_end, p50/p90 por semana, `NavegacaoTelemetria` | ausente da main |
| `chore-cron-limpeza-e-sessoes` | fila de escrita da uapi + aparelho do portal | migration `20270109150000` **já está em produção** |
| `fix-limpeza-desafio-passkey` | agenda limpeza de desafio vencido | cron `limpar_desafios_de_passkey_vencidos` **já existe em produção**; migration sem registro |
| `fix-lote-edge-front` (27 commits) e `fix-migration-orfa-7k` (8) e `fix-rpc-aprovacao-papel` (10) | passkey no registro de contratos, 18 documentos com afirmação falsa corrigida, comprovante por WhatsApp, hardening de RPC de aprovação | a revalidar, commit a commit |

## Como isso foi medido
- `git cherry main <branch>` para commits sem patch equivalente.
- `git rev-parse origin/<branch>:<arquivo>` contra `origin/main:<arquivo>` e `git merge-base --is-ancestor` para conteúdo.
- Management API `/database/migrations` e `cron.job` para o que está em produção.

Nenhuma branch foi apagada. As que sobram ficam com tag `arquivo/<data>/<nome>` antes de qualquer remoção.
