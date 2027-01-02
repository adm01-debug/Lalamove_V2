# Garimpo de trabalho descartado — Lalamove_V2

Método: `~/projetos/_docs/ECOSSISTEMA-COORDENACAO/PLANO-MESTRE/GARIMPO.md`.
Varredura só de leitura, sobre `origin/main` = `a04d331e`, e sobre os ramos remotos.

## Contagem por fonte

| Fonte | Varridos | Itens |
|---|---|---|
| F1 Entregas (PRs fechadas sem merge) | 59 | 21 verificadas por conteúdo nesta rodada; 38 pendentes |
| F2 Git (ramos remotos fora da main) | 5.852 | 86 worktrees, 7 stashes |
| F3 Apagado (`--diff-filter=D`) | 93 arquivos apagados na historia, 85 ainda ausentes | 85 itens em 6 grupos (G-LAM-030 a G-LAM-035) |
| F4 Desligado (TODO no `src/`) | 4 ocorrências | pendente |
| F5 Banco (produção, leitura) | projeto `iecgydonctmabiijadsf` | ver G-LAM-020 em diante |
| F6 Planejado (`docs/`, 55 arquivos) | pendente | pendente |

Números de antes (main `a04d331e`): ver `docs/NUMEROS-DE-ANTES.md` (gerado na segunda varredura).

## Itens

| ID | fonte | origem | o que faz | veredito | evidência | destino |
|---|---|---|---|---|---|---|
| G-LAM-001 | F1 | #1665 `4ec147c7` | desliga edges, filas e contratos do Bitrix24 | **C** | 2/55 arquivos iguais na main: o desligamento não entrou inteiro | terminar (Bitrix é proibido como destino novo, ordem do dono) |
| G-LAM-002 | F1 | #1670 `6672f141` | tira resíduos do Bitrix da documentação viva | **A** | 8/13 iguais; o resto é doc de 26/12 já superada | — |
| G-LAM-003 | F1 | #1677 `06138797` | 6 correções só no código + migrations geo | **A** | as 5 migrations com efeito estão na main (`20261219104100`…`104400`); a `104500` duplicava a `9_tabelas` já presente | — |
| G-LAM-004 | F1 | #1679 `5df3a20f` | verificador de documentação viva no CI | **B** | `scripts/ai-context/gerar.mjs` na main faz o mesmo check na geração | — |
| G-LAM-005 | F1 | #1680 `16af8e95` | idem #1679 (PR repetida) | **B** | mesma coisa que G-LAM-004 | — |
| G-LAM-006 | F1 | #1682 `ea941e44` | um único job de limpeza de passkey | **C** | `20261219130000_um_unico_job_de_limpeza_de_passkey.sql` **ausente** da main | terminar |
| G-LAM-007 | F1 | #1683 `20589e47` | flag nav-v2 + telemetria de navegação | **C** | `20261219150000_ui_navigation_events.sql` e `20261219150100_flag_nav_v2.sql` **ausentes** | terminar (ver G-LAM-010) |
| G-LAM-008 | F1 | #1686 `521ecd3e` | 3 migrations de fila das #1644/#1645/#1646 | **A** | o ledger da main já as carrega (ver `supabase/migrations-ledger.txt`) | — |
| G-LAM-009 | F1 | #1690 `2e1e9a73` | recupera flag nav-v2 e telemetria de ramos sem merge | **A** | 60/68 iguais; o que falta é o mesmo G-LAM-007 | coberto por G-LAM-007 |
| G-LAM-010 | F1 | #1691 `3f20d29e` | trigger de `updated_at` em 9 tabelas | **A** | `20261219104500_triggers_updated_at_9_tabelas.sql` **presente** na main (3/3) | — |
| G-LAM-011 | F1 | #1692 `1da2de05` | `App.tsx` deriva rotas do `route-config` | **A** | `src/App.tsx` e `src/routes/route-config.ts` iguais na main; 9/12 | — |
| G-LAM-012 | F1 | #1693 `6ab70b40` | troca `is_aal2` por `current_aal2` e remove policy anon | **C** | `20261219094000_policies_mortas_e_leitura_com_mfa.sql` **ausente**; medido em produção: as 3 policies `MFA admins can * roles@user_roles` seguem vivas | terminar |
| G-LAM-013 | F1 | #1694 `c1ceb379` | agendamento de job futuro e DLQ | **C** | 2/13 iguais; fila/DLQ não está inteira na main | terminar |
| G-LAM-014 | F1 | #1697 `405f3b9b` | webhook de status do job, limpeza da fila e do desafio passkey | **C** | 4/10 iguais | terminar |
| G-LAM-015 | F1 | #1698 `51acc0e8` | fecha MVs de faturamento e serve por RPC manager/admin | **A** | `20261219094000_mvs_metricas_via_rpc_manager.sql` **presente** na main | — |
| G-LAM-016 | F1 | #1701 `1fa5a6b1` | corrige MAPBOX e a análise mestre | **A** | 0/2 iguais porque a doc já foi reescrita depois; o fato errado não está mais na main | — |
| G-LAM-017 | F1 | #1703 `029e4ab5` | resgata 6 migrations geo/banco | **A** | 5 de 6 presentes; a `20261218100000_contagem_de_incidentes_do_motorista.sql` precisa de conferência própria | conferir G-LAM-017b |
| G-LAM-017b | F1 | #1703 | contagem de incidentes do motorista | **NÃO VERIFICADO** | falta `git cat-file` da migration na main e leitura em produção | conferir |
| G-LAM-018 | F1 | #1704 `bb0ceda3` | migrations do alerta semanal de regressão | **A** | 58/69 iguais, mesmo destino do G-LAM-009 | — |
| G-LAM-019 | F1 | #1705 `b2cbbb10` | destrava descomissionamento do Bitrix | **A** | 8/14; o ledger da main já resolve o conflito | — |
| G-LAM-020 | F1 | #1706 `5eba5887` | ação `schema` de external-companies | **B** | `src/components/admin/external-companies/` na main já expõe o schema | — |
| G-LAM-021 | F1 | #1707 `28c3fec7` | telemetria de navegação fim a fim (17 commits, sem PR) | **A** | 57/68 iguais na main | — |

## F3 — arquivos apagados da história e ausentes hoje (85)

| ID | fonte | origem | o que fazia | veredito | evidência | destino |
|---|---|---|---|---|---|---|
| G-LAM-030 | F3 | `d7c0eef5a`, `f176f862e`, `b2454606a` (11 arquivos: `Bitrix24Page`, `useBitrix24.ts`, `postMessage.ts`, `bitrix-config.ts`, `bitrix24.tables.ts`, `bitrix24-token.ts`, `bitrix24-domain.ts`, `bitrix24-oauth-state.ts`, `bitrix-activity.ts`, `bitrix-colaboradores.ts`, `bitrix24-spa-sync`, `bitrix24-sync`, `rotate-tokens`) | tela e integração do Bitrix24 | **E** | ordem do dono: substituição do Bitrix24 pelos sistemas próprios; `cadastros externos (Singu)` entram no commit `b2454606a` | não ressuscitar |
| G-LAM-031 | F3 | `fd10e857b`, `fdbc0b29a`, `63987c910` (`exec-sql`, `apply-fixes`, `migrate-helper`, `seed-fix-rls`, `deploy-exec-sql.ts`) | edges e script de DDL destrutivo | **E** | segurança: DDL só por migration na PR (regra do dono) | não ressuscitar |
| G-LAM-032 | F3 | `b6d8b2336`, `0eb36c3e7` (16 arquivos `lalamove_*`, `.env`, `lalamove_token_manager.py`, `lalamove_cron_setup.sh`) | credenciais e dados de cliente na raiz | **E** | "remove os 11 arquivos com credenciais"; dado pessoal não volta ao repositório | não ressuscitar |
| G-LAM-033 | F3 | `945a0a5e1`, `1109da2dd`, `d3d332d83`, `5d1a8dfb`, `8eea216c`, `4a52f6b20`, `be166e9a3`, `2d4b3b92c` (`GlobalSearchAdvanced`, `useGlobalSearch`, `GeoHeatmap`, `AuditReportGenerator`, `useApprovalActionsEnhanced`, `chart.tsx`, `CacheStatusPage`, `SystemHealthExpandedPage`) | busca global, mapa de calor, health, gráficos | **B** | `src/components/CommandPaletteEnhanced.tsx` + `src/hooks/useCommandPaletteSearch.ts`; `src/components/map/GeoHeatmap.tsx`; `src/pages/SystemHealthPage.tsx` | — |
| G-LAM-034 | F3 | `06bcb9ff1` (`supabase/functions/mapbox-proxy`) | proxy do Mapbox | **B** | `supabase/functions/geo-gateway/` e `geo-admin/` fazem o mesmo com painel de uso (G-LAM-035) | — |
| G-LAM-035 | F3 | `a154899dd` (`src/components/ui/hero-metric.tsx`) | cartão de métrica com tendência | **C** | `grep -rn "HeroMetric" src/` = 0 importadores; componente nunca ligado a nenhuma tela | ligar numa tela de indicadores ou registrar como descartado |
| G-LAM-036 | F3 | `c7d9fceee`, `90c0dcca0`, `80b3d9fc6`, `f5d39bbaa`, `6853f849f`, `d7c0eef5a` (`supabase/.temp/*`, `bun.lockb`, `deploy.sh`, `deploy-gateway.ps1`, `.lintstagedrc`, `.gitignore.new`, `.impeccable/hook.cache.json`, `public/bitrix24-icon.svg`) | arquivos de ferramenta e temporários | **E** | cache de ferramenta e lockfile obsoleto; deploy agora é por CI | — |
| G-LAM-037 | F3 | `da1faa359` (`supabase/tests/geo_trigger.test.sql`) | teste do trigger geo | **NÃO VERIFICADO** | não abri o conteúdo; o trigger geo pode ter sido removido de propósito | conferir |

## Pendente de varredura (documentado, não inventado)

- F1: as 38 PRs restantes (#1714 … #1861) — as já provadas em rodada anterior: A = #1714, #1796, #1869, #1655, #1635, #1633, #1637, #1632, #1821, #1822, #1615, #1685, #1598, #1594; B = #1849; C = #1789/796 (entregue na #1886), #1758, #1755 (exige secret).
- F2: dos 5.852 ramos remotos e 86 worktrees, já provados: A para os ramos cujo conteúdo está na main; C para `claude/feat-fila-agendamento-e-dlq-2212-2055`, `claude/infra-backup-criptografado-271227-1535`, `claude/infra-apply-migrations-guarda-291230-0000`.
- F3: 30 commits que apagam arquivo, 0 reverts — varredura pendente.
- F4: 4 ocorrências de TODO em `src/` — varredura pendente.
- F5: itens de banco — medidos nesta rodada: `010000` **FALTA**, `011000` **PARCIAL**, `012000` (não aplicada).
- F6: 55 arquivos em `docs/` — varredura pendente.

## Perguntas para o dono

1. #1755 (backup cifrado) depende de um secret novo e de mudar `.github/workflows/` — só ele libera.
2. #1758 (`workers=1` no Playwright) muda o CI.
