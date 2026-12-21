# Contrato de query params de tela (UX-145, UX-147, UX-148, UX-149, UX-151)

Filtros, abas, paginação e o item aberto em modal/detalhe vivem na URL. Recarregar
a página (F5) ou compartilhar o link reproduz a mesma tela.

## Regras gerais

- Valor igual ao padrão **não** vai para a URL (query curta e link limpo).
- Valor inválido é ignorado e cai no padrão (nunca quebra a tela).
- Alterar um parâmetro preserva os demais.
- Fechar modal/detalhe remove **só** o parâmetro dele (não mexe em filtros).
- Abrir e fechar overlay usa `push` (etapas 146 e 150): o Voltar fecha o modal aberto e,
  com o modal já fechado, sai da tela. Filtro, busca, aba e paginação usam `replace`
  (etapa 153): trocar filtro não enche o histórico de teclas digitadas.
- A busca global anexa `?q=<termo>` ao destino; se o destino já tem `highlight`,
  os dois convivem (o `q` filtra a lista, o `highlight` abre o item).
- Todo parâmetro de tela passa por `useSearchParamsState` (valor simples) ou
  `useOverlayParam` (id de modal). Nunca ler/escrever `useSearchParams` solto em
  tela nova.

## Helpers

| Helper | Uso | Retorno |
|---|---|---|
| `useSearchParamsState(chave, padrao, valoresValidos?, opcoes?)` | filtro/aba/paginação (`opcoes.replace`, padrão `false`; `opcoes.resetar` lista chaves apagadas ao trocar o valor, ex.: `['page']`) | `[valor, setValor]` |
| `useOverlayParam(chave)` | id de modal/detalhe (abre/fecha com `push`) | `[id, abrir, fechar]` |
| `useHighlightParam()` | `?highlight=<id>` vindo da busca global | `{ highlightId, clearHighlight }` |

## Parâmetros

### Globais

| Param | Tela | Valores | Padrão | Observação |
|---|---|---|---|---|
| `q` | `/orders` (e destinos da busca global) | texto | vazio | termo de busca; debounce grava na URL |
| `highlight` | `/orders`, `/drivers`, `/alerts`, `/approvals` | id | ausente | convertido para o param do overlay (`pedido`, `motorista`, `alerta`, `item`) e removido da URL |
| `aba` | várias (ver abaixo) | lista da tela | 1ª aba | mantém a aba ativa no F5 |

### `/orders`

| Param | Valores | Padrão | Observação |
|---|---|---|---|
| `q` | texto | vazio | busca |
| `status` | `PENDING`, `MATCHED`, `ON_GOING`, `PICKED_UP`, `COMPLETED`, `CANCELLED`, `REJECTED`, `EXPIRED`, `QUOTED`, `ASSIGNING_DRIVER`, `DELIVERING` | `ALL` | status fora da lista cai em `ALL`; trocar status volta para a página 1 |
| `page` | inteiro ≥ 2 | `1` | página 1 é omitida |
| `size` | tamanho válido de `PAGE_SIZE_OPTIONS` | `20` | trocar o tamanho volta para a página 1 |
| `pedido` | id do pedido | ausente | abre `OrderDetailModal`; busca no banco se o pedido não está na página; id inexistente mostra erro e limpa o param |
| `novo` | `1` | ausente | abre `NewOrderDialog` dirigido pela URL; fechar o wizard remove o param (etapa 148) |
| `highlight` | id do pedido | ausente | vira `pedido=<id>` |

Link de exemplo: `/orders?status=DELIVERING&pedido=abc-123`
Link de novo pedido: `/orders?novo=1`
Link de busca: `/orders?q=Maria%20Silva`

### `/alerts`

| Param | Valores | Padrão | Observação |
|---|---|---|---|
| `severity` | `ALL`, `CRITICAL`, `WARNING`, `INFO` | `ALL` | filtro de severidade |
| `groupBy` | `none`, `severity`, `type`, `time` | `severity` | agrupamento |
| `sortBy` | `newest`, `oldest`, `severity` | `newest` | ordenação |
| `viewMode` | `list`, `compact` | `list` | modo de visualização |
| `alerta` | id do alerta | ausente | abre o detalhe; busca por id se não estiver na lista |
| `highlight` | id do alerta | ausente | vira `alerta=<id>` |

### `/drivers`

| Param | Valores | Padrão | Observação |
|---|---|---|---|
| `status` | status de motorista ou `ALL` | `ALL` | filtro de status |
| `filtros` | string codificada pela tela | vazio | filtros avançados |
| `motorista` | id do motorista | ausente | abre o perfil; busca por id se não estiver na lista |
| `highlight` | id do motorista | ausente | vira `motorista=<id>` |

### `/incidents`

| Param | Valores | Padrão | Observação |
|---|---|---|---|
| `incidente` | id do incidente | ausente | abre `EditIncidentDialog`; se não estiver na lista, busca por id |

### `/approvals`

| Param | Valores | Padrão | Observação |
|---|---|---|---|
| `aba` | `pending` ou demais abas da tela | `pending` | aba ativa |
| `item` | id do item | ausente | item em foco na fila |
| `highlight` | id do item | ausente | vira `item=<id>` |

### Demais telas com `aba`

Cada tela valida a própria lista de abas; valor desconhecido cai na primeira:

- `/rate-limit` — `blocked`, `whitelist`, `logs`
- `/map-tools` — `optimization`, `matrix`, `isochrone`, `map-matching`, `static-image`, `tilequery`
- `/advanced-reports` — `cost`, `performance`, `geography`
- `/roles` — `users`, `permissions`
- `/reports` — `overview`, `drivers`, `distribution`
- `/messaging-settings` — `provedores`, `custo`, `metricas`, `rotas`, `templates`, `optouts`, `ledger`
- `/user-preferences` — `appearance`, `language`, `notifications`, `accessibility`
- `/bitrix24` — `link`, `mappings`, `history`, `settings`

### Outros filtros por URL

| Tela | Param | Valores |
|---|---|---|
| `/contacts` | `tipo` | `all` ou tipo de contato |
| `/notification-history` | `canal` | `ALL` ou canal válido |
| `/notification-history` | `status` | `ALL` ou status de envio válido |
| `/reports` | `periodo` | `7` (padrão), `14`, `30`, `60`, `90` |
| `/analytics` | `periodo` | `7` (padrão), `14`, `30`, `90` |

## Testes

- `src/hooks/__tests__/useOverlayParam.test.tsx` — ler, abrir e fechar preservando filtros.
- `src/hooks/__tests__/useAlertsUrlState.test.tsx` — padrões, valores válidos/inválidos e omissão do padrão.
- `src/hooks/__tests__/usePedidoPorId.test.tsx` — pedido na lista, fora da lista e inexistente.
- `src/hooks/__tests__/useCommandPaletteSearch.q.test.tsx` — busca global levando `?q=` e `highlight`.
