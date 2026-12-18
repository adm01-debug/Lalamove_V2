# Navegação — guia para agentes

Ler antes de mexer em rota, menu, breadcrumb, botão Voltar, modal, aba, filtro na URL ou atalho.
Divergiu do código → corrija este arquivo no mesmo PR.

## Fonte única do mapa de rotas

- `src/routes/route-config.ts` é a fonte de verdade de rótulo, seção, papel e hierarquia
  (`parent`) de cada tela. O breadcrumb (`src/components/ui/smart-breadcrumbs.tsx`) e o
  `BackButton` derivam dele; não crie tabela paralela de rotas.
- `src/App.tsx` declara as rotas: públicas (`/auth`, `/forgot-password`, `/reset-password`,
  `/mfa-verify`, `/mfa-enroll`, `/unauthorized`) e protegidas dentro de `NavigationHistoryProvider`
  + `AppLayout` + `ProtectedRoute` (`requireMFA`, `requiredRole` = `viewer | operator | manager | admin`).
- Tela nova: entra no menu em `src/components/layout/sidebar-config.ts`, ganha entrada em
  `route-config.ts` (com `parent` quando tem tela acima) e `<Route>` em `App.tsx`. Tela que não
  deve aparecer no menu entra em `ROTAS_FORA_DO_MENU`.
- Rota legada vira `<Navigate to="..." replace />` (`/dashboard` → `/`, `/map` → `/live-map`,
  `/cache-status` → `/cache-monitoring`, `/system-health-expanded` → `/system-health`).
- `*` cai no `NotFound` dentro do layout, mantendo cabeçalho, menu e breadcrumb.

## Carregamento da rota

- `SuspenseWrapper` + `RouteLoadingGuard`: se o chunk da rota não montar em 10 s
  (`TIMEOUT_CARREGAMENTO_MS`), mostra erro navegável com "Tentar de novo" e "Voltar para <destino>"
  (destino pela hierarquia do `route-config`, nunca `navigate(-1)` cego).
- `RouteProgressBar` + `FallbackDeRota`: barra de progresso no topo (aparece após 150 ms, anunciada
  com `role="progressbar"` e `aria-live`), alimentada por `src/components/layout/route-progresso.ts`.

## Layout, menu e preferências

- `src/components/layout/AppLayout.tsx` monta `Sidebar` (desktop), `MobileSidebar`,
  `MobileBottomNav`, `Header` e o conteúdo. Itens visíveis filtram por papel
  (`meetsRole`/`getHighestRole`, `src/lib/roles.ts`).
- Menu recolhido e categorias abertas vivem em `src/components/layout/preferencias-menu.ts`
  (chaves `lalamove:menu:recolhido` e `lalamove:menu:categorias-abertas`); recolher o menu numa
  aba reflete nas outras via evento `menu-lateral` do `uiChannel`.
- Atalhos: `src/lib/shortcuts.ts` e `NAVEGACAO_POR_LETRA` (G + letra); `?` abre a ajuda.
- `useHeaderActions` (`src/components/layout/header-actions-contexto.ts`) registra acoes da tela no canto
  superior direito do `Header` (`HeaderActionsProvider` no `AppLayout`); limpa no unmount.

## Botão Voltar e histórico

- Use `BackButton` (`src/components/ui/back-button.tsx`). Ele:
  1. fecha o overlay do topo antes de navegar (`useOverlayStack().fecharTopo()`);
  2. sobe a hierarquia com `destinoDeVoltar(pathname, previous)` (`route-config.ts`);
  3. some em rota raiz (sem `parent`), anuncia o destino no `aria-label`, expõe
     `aria-keyshortcuts` e executa o mesmo Voltar pelo atalho Alt+← (⌘+← no macOS) em
     `src/hooks/useVoltarComAtalho.ts`.
- `NavigationHistoryProvider` (`src/hooks/navegacaoProviders.tsx`) guarda a pilha em
  `sessionStorage` (`lalamove:navegacao:historico`), empilhando caminho + query para o Voltar
  devolver os filtros. POP desempilha; REPLACE substitui.
- Proibido: `navigate(-1)` como Voltar de tela, `window.history.length` para decidir destino,
  ou `window.location` para trocar de rota.

## Estado na URL

- Filtros e abas: `useSearchParamsState(chave, padrao, valoresValidos)` em
  `src/hooks/useSearchParamsState.ts` (valor igual ao padrão não vai para a URL; valor inválido cai
  no padrão). Contrato em `docs/UX_QUERY_PARAMS.md`.
- Modal/detalhe aberto: `useOverlayParam(chave)` em `src/hooks/useOverlayParam.ts` — abre e fecha
  com `push` (etapas 146/150: o Voltar fecha o modal), e fechar remove só o próprio parâmetro.
- Filtro, busca, aba e paginação passam `{ replace: true }` ao `useSearchParamsState` (etapa 153).
- `useScrollRestoration` restaura a rolagem de cada entrada do histórico pelo `location.key`.

## Saída protegida e transição

- `SaidaProtegidaProvider` (`src/components/layout/saida-protegida.tsx`): tela com formulário
  sujo registra o descarte via `useDirtyTracker`; menu, FAB e atalho passam por `sairPara` e
  mostram `ConfirmarDescarte` em vez de perder o preenchimento.
- Trocas de tela usam `useTransicaoDeRota` (View Transition quando o sistema não pede movimento
  reduzido).

## Acessibilidade da troca de rota

- `useAcessibilidadeDeRota` (`src/hooks/useFocoDeRota.ts`): move o foco para
  `h1[data-titulo-da-rota]` sem rolar e anuncia "<Tela> carregada" ao leitor de tela; título da
  aba via `useDocumentTitle`.

## Sincronia entre abas

- `src/lib/uiChannel.ts`: canal único `lalamove-ui` via `BroadcastChannel`, com fallback pelo
  evento `storage` (`lalamove-ui-evento`). Todo payload recebido passa por validação estrita em
  `ehEventoUi` antes de qualquer efeito (escrita à mão, sem `zod`: `uiChannel` entra no bundle
  inicial por `useTheme` e `zod`/`zod/mini` estourava o budget de `initial-js`).
- Eventos: `pedido-criado` (invalida pedidos em `useSincroniaEntreAbas`), `tema-alterado`
  (`useTheme`), `menu-lateral` (`Sidebar`), `menu-categorias` (`Sidebar`/`MobileSidebar`). Publicar/assinar
  novos eventos adicionando o tipo em `EventoUi` e o caso correspondente em `ehEventoUi`.

## Onde estão os testes

- `src/components/ui/__tests__/back-button.overlay.test.tsx`, `src/hooks/__tests__/useOverlayParam.test.tsx`,
  `src/hooks/__tests__/useSearchParamsState.test.tsx`, `src/lib/__tests__/uiChannel.test.ts`,
  `src/hooks/__tests__/useSincroniaEntreAbas.test.tsx`,
  `src/components/layout/RouteProgressBar.test.tsx`, `src/components/layout/RouteSkeleton.test.tsx`,
  `src/components/RouteLoadingGuard.test.tsx`, `src/hooks/__tests__/driverFiltersUrl.test.ts`.

## Telemetria de navegação

- `src/services/navigationTelemetry.ts`: `trackNavigation(evento)` enfileira; envia em lote (10 eventos ou
  5 s) pela RPC `registrar_eventos_navegacao` e descarrega no `pagehide`. Nunca lança nem espera a rede.
  Só envia rota normalizada (`normalizarRota`: id vira `:id`, só `status|aba|page|severity` de filtro vai).
- `src/hooks/useRegistroDeNavegacao.ts` (ligado no `AppLayout`): grava `route_change` com `from_path`,
  `to_path`, `via` e `duration_ms`; `marcarVia('menu'|'back-button'|…)` diz como a próxima troca acontece;
  `popstate` marca `browser-back`; detecta `rage_click` (3 cliques no mesmo controle em 1 s → `via` = `data-track-id`).
- Eventos instrumentados: `route_change`, `back_click` (`BackButton`), `overlay_open/close` (pilha central),
  `wizard_step`/`wizard_abandon` (`NewOrderDialog`), `guard_blocked` (`SaidaProtegidaProvider`), `rage_click`.
  `dead_end` e `browser_back` são derivados dos eventos já gravados (POP + duração), não emitidos à parte.
- Tabela `ui_navigation_events` (migration `20270110120000`): leitura só admin; escrita só pela RPC (user_id
  = `auth.uid()`); retenção de 90 dias pelo cron `ui-navigation-retencao` (04:40). Leitura da tela:
  RPC `navegacao_visao_geral(_horas)` → aba **Navegação** em `/telemetria?aba=navegacao`
  (`src/components/admin/telemetry/NavegacaoTelemetria.tsx`).
