# Auditoria de órfãos de `src/` — 17/12/2026

Base: `main` em `0dad59ff`. Sucessora da auditoria de 14/12 (`docs/auditorias/orfaos-e-pendencias-2026-12-14/`),
que cobriu o mesmo eixo com 11 arquivos órfãos e 378 exports sem consumidor. Aqui a medição foi refeita do
zero no commit atual, com grafo de imports próprio, e a classificação dos exports foi revista item a item.

Banco de produção conferido **só pelas migrations do repositório**: nenhum MCP desta sessão aponta para
`iecgydonctmabiijadsf` (`AGENTS.md` > Banco). Afirmação sem evidência está marcada **NÃO VERIFICADO**.

## 1. Como foi medido

Grafo de imports montado a partir das entradas reais de produção, resolvendo `@/` (tsconfig/vite),
`import()`/lazy, `export ... from` e `vi.mock`:

- Entradas: `src/main.tsx` (único `<script>` de `index.html:67`), `src/lib/previewHosts.ts`
  (importado por `vite.config.ts`) e `src/test/setup.ts` (`vitest.config.ts` > `setupFiles`).
- **Órfão** = arquivo de `src/` com `export` inalcançável a partir dessas entradas — ilhas inclusas
  (órfão importado só por órfão) e arquivos usados só por teste.
- Re-export em `index` não foi contado como uso (nenhum caso: `barrelOnly: 0`).
- `knip` foi tentado via `npx knip@5` e falhou com `Module load error`; a medição é do script próprio,
  cujo resultado foi confirmado arquivo a arquivo com `grep`.

| Métrica | Valor |
|---|---:|
| Arquivos `.ts`/`.tsx` em `src/` | 859 |
| Testes (`*.test.*`, `*.spec.*`, `__tests__/`, `__mocks__/`) | 261 |
| Arquivos de produção | 598 |
| Alcançáveis a partir das entradas | 593 |
| **Órfãos de arquivo** | **5** |
| Exports sem nenhum consumidor fora do próprio arquivo | 566 |
| Rotas registradas sem menu **e** sem link | 0 |

Rotas: 56 registradas em `src/App.tsx`; as 6 sem entrada de menu (`/auth`, `/forgot-password`,
`/reset-password`, `/mfa-verify`, `/mfa-enroll`, `/unauthorized`) são alcançadas por navegação
programática — `src/components/auth/ProtectedRoute.tsx:82,98,169`, `src/components/layout/AppLayout.tsx:318`,
`src/pages/AuthPage.tsx:229`.

## 2. Órfãos de arquivo (5)

Detalhe em [`orfaos-arquivos.csv`](orfaos-arquivos.csv). Nenhum é categoria A: três têm versão viva
(`chart.tsx`, `useSystemHealth.ts`, `lalamoveGuards.ts`) e dois são utilitários de teste declarados no
próprio cabeçalho (`wcag.ts`, `schemas.generated.ts`).

## 3. Exports sem consumidor (566)

Lista completa em [`exports-sem-consumidor.csv`](exports-sem-consumidor.csv). A maior parte **não é código
morto**: 233 são tipos/interfaces e boa parte dos 333 valores é função chamada dentro do próprio módulo (o
`export` é que é supérfluo). O recorte que de fato nunca executa está nos itens A abaixo e nos C
registrados no CSV.

## 4. Itens A — feature perdida (9 levantados, 6 para ligar)

[`itens-a.csv`](itens-a.csv). Três não viram religação:

- **A1 (indicador de conexão no cabeçalho)** — RECLASSIFICADO PARA B na verificação. O comentário do
  componente (`src/components/pwa/OfflineIndicator.tsx:84`, "Status badge for header/nav") sugere o header,
  e o header de fato não tem indicador nenhum — mas o app já avisa: `src/App.tsx:148` monta
  `OfflineIndicator`, que renderiza um banner fixo no topo quando offline
  (`src/components/pwa/OfflineIndicator.tsx:12-25`). Ligar o badge duplicaria o aviso.

- **A8 (preferências offline em IndexedDB)** — BLOQUEADO. Ligar `useOfflineSettings` cria uma sexta cópia
  de preferências ao lado do `localStorage` de `useSoundSettings`, `usePushNotifications`,
  `quietHours.ts` e `typePreferences.ts`. É migração de arquitetura, não religação
  (`AGENTS.md` > Postura).
- **A9 (posição do motorista pela edge `get-driver`)** — AGUARDANDO APROVAÇÃO. A ação existe
  (`supabase/functions/lalamove-api/index.ts:1769`), está liberada para `viewer` (`:1125`), tem contrato
  e rota no gateway (`supabase/functions/lalamove-gateway/route.ts:104`) e **nenhum chamador**. Ligar com o
  `refetchInterval` de 15 s que o hook órfão previa (`src/hooks/useLalamove.ts:141`) consome quota da API
  Lalamove por pedido aberto — decisão de custo é do dono.

Os outros seis (A2–A7) são religação de ponta a ponta sem DDL, sem segredo e sem custo novo.

## 5. NÃO VERIFICADO

- Estado real das tabelas em produção (`cache_refresh_log`, `drivers`, `runtime_error_logs`,
  `driver_evaluations`): conferido só nas migrations e no ledger `supabase/migrations-ledger.txt`,
  porque nenhum MCP desta sessão alcança `iecgydonctmabiijadsf`.
- `knip`/`madge` como segunda opinião: `knip` não executou neste repositório (erro de carga de módulo).
