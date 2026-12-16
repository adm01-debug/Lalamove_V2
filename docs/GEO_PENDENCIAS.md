# O que ficou desligado ou para depois

Levantamento do estado final da camada geo. Cada item diz **por que** ficou de fora e **o que
destrava** — para não virar dívida invisível.

## Funções com `provider: 'off'`

| Função | Estado | Motivo | Destrava |
|---|---|---|---|
| `validate` | desligada | só o Google tem o Address Validation API; sem `GOOGLE_MAPS_SERVER_KEY` não há o que chamar | Bloco 2 (etapas 24–29) + chave do Google |
| `snap` | ligada só no Mapbox | Map Matching é Mapbox-only | provedor Google não tem equivalente direto |
| `isochrone`, `optimization`, `tilequery` | ligadas só no Mapbox | `provider.raw` — APIs sem par no Google | — |

## Provedores

- **Google**: a chave `GOOGLE_MAPS_SERVER_KEY` **existe** no projeto Supabase (conferido via
  Management API em 16/12/2026) e `resolver.ts` escolhe por `geo_settings` + orçamento, então a
  condição de código e de credencial está satisfeita. O que segue desligada é cada função
  `provider: 'off'` cuja ativação é decisão de negócio (ver primeira tabela deste documento).
  A frase antiga ("nunca ativado, falta a chave") estava desatualizada.
- **3º provedor (etapa 82)**: a interface `GeoProvider` está pronta para receber outro provedor,
  mas nenhum foi implementado. Sem demanda de negócio no momento.

## Recursos do Mapbox não usados

| Recurso | Etapa | Motivo |
|---|---|---|
| `tk` temporário | 10 | o `pk.` público funciona e o `sk.` de servidor não existe; o `tk` exigiria rotina de renovação |
| `depart_at` (tráfego futuro) | 50 | exige plano com histórico de tráfego; ganho marginal no volume atual |
| Mapbox Standard (`style`) | 59 | o estilo atual (`streets-v12`) atende; Standard muda o contrato de camadas do front |

## Dependências do dono (sem rota MCP)

1. `MAPBOX_SERVER_TOKEN` (`sk.` com scopes mínimos, nenhum `*:write`) — habilita Search Box e
   Geocoding v6 no servidor, além de tirar o `pk.` do backend. **Status em 16/12/2026: ausente**
   (conferido na lista de secrets do projeto).
2. Restringir `allowedUrls` do `pk.` no painel Mapbox — hoje o token público aceita qualquer origem.
3. `GOOGLE_MAPS_SERVER_KEY` — **já cadastrada** (16/12/2026); não é mais pendência.
4. Remover a edge `mapbox-proxy` em produção — **feito**: ela não está no repositório (etapa 61) nem
   entre as 38 functions deployadas (conferido na Management API em 16/12/2026).

## Bloqueios de infraestrutura

- ~~GitHub Actions com budget esgotado~~ — **resolvido**: o CI da `main` roda e fica verde
  (as PRs do projeto mergearam com `state=CLEAN` em 16/12/2026). A frase anterior estava
  desatualizada e chegou a orientar PRs a esperar um limite que não é mais problema.
