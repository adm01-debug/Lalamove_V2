# Auditoria Lalamove V2 — 14/12/2026: o que falta no sistema, órfãos religados e bloqueios

Base: `main` em `40f4d89` (14/12, 02:44 UTC). Somente leitura no banco de produção: **nenhum MCP desta sessão
aponta para `iecgydonctmabiijadsf`**, então o estado do banco foi conferido só nas migrations do repositório.
Toda afirmação traz arquivo:linha, comando ou id de run/deploy. Sem isso, está marcada **NÃO VERIFICADO**.

Arquivos deste diretório:

| Arquivo | O que tem |
|---|---|
| [`itens.csv`](itens.csv) | Os 892 itens de plano × código, com status revalidado em 14/12 e o status depois dos merges da sessão |
| [`orfaos-arquivos.csv`](orfaos-arquivos.csv) | Os 11 arquivos órfãos de `src/`, com categoria, evidência e destino |
| [`orfaos-exports.csv`](orfaos-exports.csv) | Os 378 exports sem consumidor, um por linha, com categoria A/B/C/D, evidência e destino |
| [`rotas-sem-menu.csv`](rotas-sem-menu.csv) | Rotas registradas sem link nem item de menu |
| [`eventos-github.md`](eventos-github.md) | Os 56 eventos recebidos na sessão (54 do GitHub e 2 checagens agendadas), cada um com o JSON e o que foi feito |
| [`anexos/`](anexos/) | Relatórios brutos por área (A a J, R) e o script do scan de órfãos |

---

## 1. O que falta no sistema (14/12)

**675 itens abertos de 892.** Desses, **140 dependem de você**: 130 aguardam ação sua (credencial, segredo,
painel, aprovação) e 10 são regras de negócio sem definição. Outros 26 são do Bitrix24, que você decidiu
descomissionar. Resolvidos: 214, mais 3 mergeados hoje com o deploy ainda pendente.
Lista completa: [`itens.csv`](itens.csv).

### 1.1 Por tipo

| Situação | Itens |
|---|---:|
| Existe, mas falta ligar ou terminar de ponta a ponta | 189 |
| Planejado e nunca iniciado | 177 |
| Parado esperando você (credencial, segredo, painel, aprovação) | 130 |
| Implementado com falha | 78 |
| Não verificável daqui (depende do banco ou painel de produção) | 37 |
| Bitrix24 (descomissionar) | 26 |
| Código morto a remover | 25 |
| Regra de negócio indefinida (decisão sua) | 10 |
| Iniciado e abandonado | 3 |
| **Total aberto** | **675** |
| Mergeado hoje, deploy pendente | 3 |
| Resolvido | 214 |

### 1.2 Por gravidade (só abertos)

| Gravidade | Itens |
|---|---:|
| Crítica | 17 |
| Alta | 97 |
| Média | 273 |
| Baixa | 288 |

### 1.3 Por área (só abertos)

| Área | Itens |
|---|---:|
| Telas e UX | 200 |
| Integrações (Lalamove, Zapp/WhatsApp, n8n, Bitrix24, mapas) | 129 |
| Dados e banco | 64 |
| Documentação desatualizada | 62 |
| Funções do servidor (edges) | 59 |
| Segurança, LGPD e acesso | 59 |
| Testes | 46 |
| Infra, CI e deploy | 31 |
| Regras de negócio | 25 |

### 1.4 O que mais pesa no negócio

1. **Deploy de produção travado agora.** Desde 14/12 às 00:05 UTC, todo deploy do projeto `lalamove-v2-pro`
   na Vercel sai `BLOCKED`, de todos os agentes, inclusive o da `main` (`dpl_51khn2GJ5EqeyFUYXJzgrVDLADwV`,
   commit `40f4d89`). A produção continua no deploy `dpl_AuNgdjPt9a521mXYrvu5vfTt7GQ8` (commit `84cb1cc`, de
   13/12 às 16:48 UTC), e nada mergeado depois disso chegou ao ar. Evidências: o projeto foi alterado às
   00:05:41 UTC (`updatedAt` de `get_project`), e os deploys bloqueados nem começam o build (`buildingAt` igual a
   `ready` igual a `createdAt`). Os outros projetos do time (`promo-brindes-v1`, `visao-v2`, `zapp-web-v2`,
   `estoki-v2`) registraram deploys no mesmo intervalo (`list_user_events` do time, 02:44–02:53 UTC; o estado
   final deles não foi conferido). A API não mostra qual campo mudou
   (**NÃO VERIFICADO**). Mexer nisso é infra, então depende de você.
2. **Fila do GitHub Actions quase parada.** Às 02:55 UTC havia 25 runs na fila e 0 rodando
   (`gh api repos/adm01-debug/Lalamove_V2/actions/runs?status=queued`). Ao longo da sessão, só um run rodou por
   vez, com cerca de 50 min cada. Por isso as PRs levam horas para receber os 7 checks obrigatórios, e o deploy
   das edges (#1020 e #1021) está parado na fila: runs `49198946878` e `49200478343`. A causa provável é o limite
   de minutos ou de concorrência da conta (**NÃO VERIFICADO**: a cobrança não aparece pela API).
3. **Segredos vazados ainda válidos** (item 262: QA-001 e outros). A chave HMAC da Lalamove, o JWT/`service_role`,
   o PAT `sbp_`, o DistanceMatrix e senhas ficaram expostos no histórico enquanto o repositório era público.
   O repositório já está privado, mas as chaves só deixam de valer quando você as rotaciona.
4. **Alertas multicanal nunca entregues** (item 263: DT-01 e outros). Faltam os segredos de canal (Evolution,
   Resend, Slack). Sem eles, os alertas de atraso e incidente não chegam a ninguém.
5. **Integração Zapp/WhatsApp com o motorista não construída** (itens 266–268 e 346–354, todos críticos). Falta
   decidir o número dedicado à logística (MSG-002), conectá-lo no Zapp (MSG-003) e cadastrar os segredos
   (MSG-087). Do lado do código, ainda não existem a geração de chave `zik_`, a edge `integration-messages`, o
   worker de entrega e o `send-text`.
6. **`pause_cron_job` e `resume_cron_job` agendam SQL arbitrário** (item 786: C-banco §3.1). São funções
   `SECURITY DEFINER` sem `search_path`, sem checagem de papel e sem `REVOKE`. É o único crítico de código que não
   depende de você, mas a correção exige migration em produção, então precisa da sua aprovação.
7. **`job-worker` aberto a qualquer usuário logado** (item 761: B-EDGE-13). **Corrigido no código** pela
   [#1020](https://github.com/adm01-debug/Lalamove_V2/pull/1020), mergeada às 02:30 UTC, mas o deploy da edge está
   na fila. Depois do deploy, a função só aceita `DISPATCHER_KEY` ou `service_role`. Se a `DISPATCHER_KEY` não
   existir em produção, o agendador para de disparar jobs (**NÃO VERIFICADO**).

<!-- SECAO-AREAS -->

---

## 2. Missão de órfãos em `src/`: medição

### 2.1 Como foi medido

- **Pontos de entrada:** `index.html:67` carrega `src/main.tsx`; `vite.config.ts:14` importa
  `src/lib/previewHosts.ts`. As rotas saem de `src/App.tsx` (lazy `import()`), e o menu de
  `src/components/layout/sidebar-config.ts`.
- **Grafo de imports por script próprio** ([`anexos/scan-orfaos.md`](anexos/scan-orfaos.md)). O script resolve o
  alias `@/` → `src/`, `import()`/lazy, `export * from` e referências por string. Re-export em barrel não conta
  como uso. Testes (`*.test.*`, `__tests__/`) ficam fora das entradas: arquivo usado só por teste conta como órfão.
- **Conferência com `npx -y knip@5 -c knip.json --include files`**: mesmo resultado, os 11 arquivos.
  Exports sem uso: `npx -y knip@5 -c knip.json --include exports --reporter json`.
- O grafo do graphify não foi usado porque `graphify-out/graph.json` não existe nesta máquina.

### 2.2 Números (re-scan na `main` 1cd7cbe; a 40f4d89 só acrescenta edges)

| Medida | Valor |
|---|---:|
| Arquivos em `src/` | 805 |
| Código (`.ts`/`.tsx`) | 798 |
| Testes | 225 |
| Código fora de teste | 573 |
| Alcançáveis a partir das entradas | 567 |
| **Arquivos órfãos** | **11** |
| Exports sem consumidor (knip) | 378 |

**Arquivos órfãos por categoria:** A (feature perdida) 0 · B (duplicata ou substituído) 6 · C (morto) 2 ·
D (intencional) 3.
**Por pasta:** `components/ui` 4 · `hooks` 3 · `lib` 2 · `types` 1 · `contracts` 1.

**Exports órfãos por categoria:** A 5 · B 45 · C 44 · D 284.
**Por pasta:** `components` 150 · `hooks` 121 · `lib` 71 · `types` 21 · `pages` 6 · `i18n` 3 · `utils` 3 ·
`routes` 2 · `integrations` 1.

Os 378 exports foram classificados em duas frentes:

- **235 tipos, constantes e funções:** classificados um a um pelo workflow `wf_fd8eb958-77a`, com 8 agentes
  (classificação seguida de verificação adversarial). Resultado: A 2 · B 24 · C 33 · D 176.
- **143 componentes e hooks:** triagem manual e com 2 agentes Explore. Resultado: A 3 · B 21 · C 11 · D 108.

### 2.3 Os 11 arquivos órfãos

| Arquivo | Cat. | Evidência | Destino |
|---|---|---|---|
| `src/components/ui/chart.tsx` | D | Primitivo shadcn mantido por decisão registrada (`docs/planos/PLANO_FRONTEND_190_ETAPAS.md:966`, `docs/qa/04-PLANO.md:4746`) | relatório |
| `src/components/ui/dataRefreshIndicator/LiveIndicator.tsx` | B | A versão viva é o `Badge variant="live"` (`badge.tsx:41`), usado em `MetricCard.tsx:127-129` | relatório |
| `src/components/ui/dataRefreshIndicator/SyncStatusBadge.tsx` | C | Extraído na #864; `git log -S"<SyncStatusBadge"` = 0 usos; só teste | relatório |
| `src/components/ui/fab-variants.tsx` | C | Só re-exportado em `floating-action-button.tsx:8`; 0 usos na história | relatório |
| `src/contracts/schemas.generated.ts` | D | Gerado por `scripts/ci/gerar-esquemas-contrato.mjs`; só teste | relatório |
| `src/hooks/useDataRefresh.ts` | B | As telas fazem o mesmo à mão (`MetricsPage.tsx:57-58`) | relatório |
| `src/hooks/useGeo.ts` | B | Fachada; as versões vivas são `useMapbox`/`useGeoSearch` | relatório |
| `src/hooks/useSystemHealth.ts` | B | Substituído por `useSystemHealthExpanded` (`SystemHealthPage.tsx:5,33`; #802) | relatório |
| `src/lib/lalamoveGuards.ts` | B | Duplicado por `isTerminalStatus` (`lalamoveOrderEdit.ts:58`) | relatório |
| `src/lib/wcag.ts` | D | Utilitário de teste (cabeçalho, linha 3) | relatório |
| `src/types/geo.ts` | B | Terceira cópia do contrato do geo-gateway; versões vivas em `useGeoSearch.ts:10,18` e `mapbox/types.ts:52-98` | relatório |

As evidências completas estão em [`orfaos-arquivos.csv`](orfaos-arquivos.csv). Pela regra da missão, os itens
B, C e D não foram apagados, refatorados nem renomeados.

### 2.4 Rotas sem link nem menu

| Rota | Cat. | Evidência |
|---|---|---|
| `/cache-status` | D | `App.tsx:172` só faz `Navigate` para `/cache-monitoring` (rota legada) |
| `/reset-password` | D | Aberta pelo link do e-mail (`ForgotPasswordPage.tsx:37`, `usePasswordResetActions.ts:48`) |
| `/auth`, `/forgot-password`, `/mfa-enroll`, `/mfa-verify`, `/unauthorized` | D | Fluxo de autenticação: `ProtectedRoute.tsx` e `AuthPage.tsx` redirecionam para elas |
| `/system-health-expanded` | D | Redirect legado (`App.tsx:171` → `/system-health`, #802) |

Nenhuma rota de tela ficou sem entrada no menu.

---

## 3. Funcionalidades perdidas (A): o que foi religado

As 4 funcionalidades A vieram do scan de exports: o arquivo era usado, mas a função ou tela exportada não tinha
consumidor. Cada uma virou uma branch e uma PR a partir da `main` atualizada.

| # | Funcionalidade | Peças órfãs | Onde foi ligada (arquivo:linha na branch da PR) | PR | Destino |
|---|---|---|---|---|---|
| 1 | Preferências de notificação (horário silencioso, tipos de alerta, som) | `NotificationPreferences.tsx`, `SoundSettingsPanel.tsx` | `AlertsHeader.tsx:5` (import) e `:70`: o botão "Configurar", antes sem handler, abre a tela. Os alertas já respeitam essas escolhas (`useRealtimeSubscriptions.ts:18`) | [#1027](https://github.com/adm01-debug/Lalamove_V2/pull/1027) | EM PR ABERTA (CI na fila; deploy depende da Vercel) |
| 2 | Incidentes no perfil do motorista | `useDriverIncidents` | `DriverProfileModal.tsx:16,110,130`: nova aba "Incidentes"; `DriverProfileTabs.tsx:221-222`: `IncidentsTab` com carregando, erro com "tentar de novo" e lista vazia | [#1028](https://github.com/adm01-debug/Lalamove_V2/pull/1028) | EM PR ABERTA (bloqueada pelo teto de bundle, ver 4.3) |
| 3 | Editar incidente (tipo, severidade, descrição) | `useUpdateIncident` | `IncidentsPage.tsx:12,23,50,311,321`: botão "Editar" nas listas desktop e mobile e `EditIncidentDialog`. Pelas migrations, a RLS de UPDATE em `driver_incidents` é só admin ou gerente (`20260108144121…sql:177-179`) | [#1029](https://github.com/adm01-debug/Lalamove_V2/pull/1029) | EM PR ABERTA (bloqueada pelo teto de bundle, ver 4.3) |
| 4 | Dimensões máximas da carga na escolha do veículo | `getServiceDimensions` (só usado em teste, `lalamoveCanonical.test.ts:46`) | `newOrder/constantes.ts:2,23-24,33`; exibido em `RouteVehicleSection.tsx:57` ("até X kg · C × L × A m") | [#1031](https://github.com/adm01-debug/Lalamove_V2/pull/1031) | EM PR ABERTA (CI na fila; deploy depende da Vercel) |

**Verificado localmente antes de cada PR, em comandos rodados nesta sessão:**

| PR | Testes | Tipos (`npx tsc --noEmit -p tsconfig.app.json`) | Lint (`npx eslint` nos arquivos tocados) | Mensagem de commit |
|---|---|---|---|---|
| #1027 | `alertsSections.test.tsx` 10/10 | 0 erros | 0 | `commit-msg-lint` OK |
| #1028 | `IncidentsTab.test.tsx` 3/3 (lista, vazio, erro) | 0 | 0 | OK |
| #1029 | `editIncident.test.tsx` 3/3 | 0 (depois de corrigir) | 0 | OK |
| #1031 | `src/components/orders/newOrder` 27/27 | 0 | 0 | OK |

Nenhum item A foi marcado **LIGADO**. Pela definição da missão, LIGADO exige PR mergeada, deploy confirmado e a
tela funcionando com request ou log real. Nenhuma das 4 PRs chegou a isso: o CI está na fila e a Vercel bloqueia
todo deploy.

**Re-scan final:** os 4 exports continuam sem consumidor na `main` (`40f4d89`) porque as PRs ainda não foram
mergeadas. O re-scan que prova a ligação só pode rodar depois dos merges (**pendente**).

---

## 4. PRs desta sessão

| PR | O que muda | Estado em 14/12 02:55 UTC |
|---|---|---|
| [#1020](https://github.com/adm01-debug/Lalamove_V2/pull/1020) `security(job-worker)` | `job-worker` exige `requireCronCaller` (`DISPATCHER_KEY` ou `service_role`); antes, qualquer usuário logado disparava jobs com `service_role` | **Mergeada** (squash `161b248`, 02:30 UTC), com os 7 checks obrigatórios verdes. Branch apagada. Deploy da edge: run `49198946878` **na fila** |
| [#1021](https://github.com/adm01-debug/Lalamove_V2/pull/1021) `fix(lalamove-uapi)` | A importação UAPI grava `CANCELLED`, que o enum `order_status` aceita, no lugar de `CANCELED`, que fazia o insert falhar; com teste | **Mergeada** (squash `40f4d89`, 02:44 UTC), com os 7 checks obrigatórios verdes. Branch apagada. Deploy da edge: run `49200478343` **na fila** |
| [#1027](https://github.com/adm01-debug/Lalamove_V2/pull/1027) `feat(alertas)` | Item A 1 | Rascunho; lint/tipos, contratos Deno e guarda AGENTS verdes; `test`, `E2E` e `security` na fila |
| [#1028](https://github.com/adm01-debug/Lalamove_V2/pull/1028) `feat(motoristas)` | Item A 2 (+ `inventario/estado/rotas.json` regerado em `d6b9e97`) | Rascunho; reprovou no teto de bundle (`total-assets` 2030,2 > 2030 KB). Refeito na fila |
| [#1029](https://github.com/adm01-debug/Lalamove_V2/pull/1029) `feat(incidentes)` | Item A 3 (+ CSS em `ae4ca79` e `rotas.json` em `334bdce`) | Rascunho; reprovou no teto de bundle (2030,1 > 2030 KB). Refeito na fila |
| [#1031](https://github.com/adm01-debug/Lalamove_V2/pull/1031) `feat(pedidos)` | Item A 4 | Rascunho; contratos Deno verdes; restante na fila |

### 4.1 Falhas de CI recebidas e o que foi feito

Cada evento está no [registro de eventos](eventos-github.md).

| Evento | PR | Causa (evidência) | O que foi feito |
|---|---|---|---|
| `Guardas de qualidade` falhou | #1029 | `bundle-budget`: `initial-css` 20,606 > 20,6 KB e `total-assets` 2030,1 > 2030 KB (job `151330820706`). A única regra de CSS nova era `hover:text-primary` | Troca por `hover:text-foreground`, que já existe em 20 telas: o CSS volta a 20,598 KB (commit `ae4ca79`). O total segue 0,1 KB acima do teto (ver 4.3); comentário na PR |
| `Guardas de qualidade` falhou | #1028 | `total-assets` 2030,2 > 2030 KB (job `151329883857`); tipos, a11y, i18n e CSS OK | Comentário na PR (ver 4.3) |
| `Guardas de perimetro` falhou | #1028 | `gerar-rotas --check`: `inventario/estado/rotas.json` não registrava o `useDriverIncidents` (job `151329884297`) | Regerado com `node scripts/inventario/gerar-rotas.mjs` (commit `d6b9e97`). A mesma falha foi encontrada e corrigida na #1029 antes do CI (commit `334bdce`). As outras guardas do job rodaram localmente nas 4 branches e passaram |
| Vercel `lalamove-v2-pro`: Deployment was blocked | todas | Bloqueio do projeto (ver 1.4, item 1) | Um comentário por PR com a evidência |
| Vercel `lalamove-v2`: Creating the Deployment Timed Out | #1020, #1021, #1027, #1028, #1029 | Projeto antigo; o deploy não chega a ser criado; aparece até na #1020, que só mexe em edge | Um comentário por PR. Esse check não está entre os 7 obrigatórios |
| Qodo "trial has ended" / Codex "review failed" | #1020 | Bots de revisão sem crédito ou com falha própria, sem apontamento | Nada a fazer |

### 4.2 Medição do bundle (build local, `npx vite build` + `node scripts/ci/bundle-budget.mjs`)

| Build | Total de assets (gzip) | CSS inicial |
|---|---:|---:|
| `main` 1cd7cbe | 2029,7 KB | 20,598 KB |
| #1027 | 2023,5 KB | 20,6 KB |
| #1028 | 2030,3 KB | 20,6 KB |
| #1029, depois do `ae4ca79` | 2030,1 KB | 20,598 KB |
| #1031 | 2029,8 KB | 20,6 KB |
| Teto (`performance-budget.json`) | 2030 KB | 20,6 KB |

### 4.3 Bloqueio do teto de bundle e conflito com a PR #1013

A `main` está só 0,3 KB abaixo do teto de `total-assets`, então qualquer tela nova estoura. A
[#1013](https://github.com/adm01-debug/Lalamove_V2/pull/1013), de outro agente, já altera `performance-budget.json`
(`total-assets` 2036 KB, `initial-css` 21,7 KB). Pela regra do `AGENTS.md` ("PR aberta nos mesmos arquivos → pare
e avise o dono"), esta sessão **não** mexeu no teto. A #1028 e a #1029 passam quando a #1013 for mergeada ou
quando você liberar outro teto.

**Falha desta sessão:** a #1013 também altera `inventario/estado/rotas.json`, e os commits `d6b9e97` (#1028) e
`334bdce` (#1029) mexeram nesse arquivo sem checar antes se alguma PR aberta tocava nele. É um arquivo gerado:
quem mergear por último precisa rodar `node scripts/inventario/gerar-rotas.mjs` de novo. Mesmo assim, é sobreposição
com PR de outro agente e fica registrada aqui.

---

## 5. Linha do tempo (UTC, 14/12)

| Hora | Fato |
|---|---|
| 13/12 16:48 | Último deploy de produção `READY` na Vercel (`84cb1cc`) |
| 00:05 | Projeto `lalamove-v2-pro` alterado na Vercel; daí em diante, todo deploy sai `BLOCKED` |
| 00:23–01:22 | Scan de arquivos (11 órfãos) e de exports (378) |
| 01:00–01:02 | PRs #1020 e #1021 abertas |
| 01:29–01:44 | PRs #1027, #1028, #1029 e #1031 abertas |
| 01:37–01:43 | Workflow `wf_fd8eb958-77a` classifica os 235 exports; sai o 4º item A (#1031) |
| 02:11 | #1029 reprova no teto de bundle; correção de CSS `ae4ca79` |
| 02:19 | #1028 reprova no inventário de rotas; correção `d6b9e97` (e `334bdce` na #1029) |
| 02:30 | #1020 mergeada (`161b248`) |
| 02:44 | #1021 mergeada (`40f4d89`); deploy de produção da `main` sai `BLOCKED` na Vercel |
| 02:55 | 25 runs na fila do Actions, 0 rodando; deploys das edges sem iniciar |

---

## 6. NÃO VERIFICADO

- **Banco de produção:** RLS, tabelas e colunas foram conferidas só nas migrations. Nenhum MCP desta sessão
  aponta para `iecgydonctmabiijadsf`.
- **`DISPATCHER_KEY` em produção:** necessária para o agendador continuar disparando o `job-worker` depois do
  deploy da #1020.
- **Qual configuração da Vercel bloqueia os deploys:** só o horário (00:05:41 UTC) é conhecido; a API não mostra
  o campo alterado.
- **Causa da fila do Actions:** limite de minutos ou de concorrência; a cobrança não aparece pela API.
- **Deploy das edges `job-worker` e `lalamove-uapi`** com as correções da #1020 e da #1021: os runs ainda estão na
  fila.
- **Tela funcionando em produção** para os 4 itens A: nenhum foi mergeado nem publicado.
- **Os 37 itens "não verificável"** do [`itens.csv`](itens.csv) dependem do banco ou de painel de produção.

---

## 7. Próximos passos

1. **Desbloquear o projeto `lalamove-v2-pro` na Vercel**: nada mergeado desde 13/12 16:48 UTC está no ar. A
   alteração foi feita às 00:05 UTC no painel do time `promo-brindes-2027`.
2. **Destravar o GitHub Actions** (minutos ou concorrência da conta): o deploy das correções de segurança
   (#1020) e de importação (#1021) está parado na fila, assim como o CI das 4 PRs de funcionalidade.
3. **Mergear a #1013 ou liberar um teto de bundle maior**: sem isso, "incidentes no perfil do motorista" (#1028)
   e "editar incidente" (#1029) não entram.
