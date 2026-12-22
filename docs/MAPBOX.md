# MAPBOX — Inventário e Referência (21/11/2026 · atualizado em 19/12/2026)

> Fonte canônica sobre a integração Mapbox no Lalamove V2.
> Plano detalhado: `docs/planos/PLANO_MAPBOX_100_ETAPAS.md`

## Runbook operacional

Incidentes (token vazado, 429, Mapbox fora, cobertura BR, fatura): `docs/RUNBOOK_MAPBOX.md`.
Terceiro provedor (HERE/TomTom): `docs/GEO_PROVIDERS.md`.

## Conta

- **Username:** `promobrindes`
- **Plano / cartão / limite:** NÃO VERIFICADO — acessar mapbox.com/account
- **Tokens existentes:** existe um token `sk.` válido para servidor (validado em 19/12/2026 contra a Directions API: HTTP 200, ver "Paridade ETA"). Os nomes/scopes exatos na conta NÃO VERIFICADO — acessar mapbox.com/account/access-tokens (valores nunca neste arquivo).
- **Secrets no projeto Supabase (19/12/2026):** `MAPBOX_ACCESS_TOKEN` presente; `MAPBOX_SERVER_TOKEN`, `MAPBOX_TOKENS_API_TOKEN` e `MAPBOX_USERNAME` **ausentes** na lista de secrets do projeto.

## Tokens do plano (etapas 2–3)

| Nome | Tipo | Scopes mínimos | Uso | Estado (19/12/2026) |
|---|---|---|---|---|
| `lalamove-v2-web` | `pk.` | `styles:read`, `fonts:read`, `styles:tiles` | Front-end via edge `get-mapbox-token` | em uso (front recebe o token pela edge) |
| `lalamove-v2-server` | `sk.` | Geocoding, Search Box, Directions, Matrix, Map Matching, Static Images, Isochrone | Edge `geo-gateway` (`MAPBOX_SERVER_TOKEN`) | token `sk.` existe e funciona; secret `MAPBOX_SERVER_TOKEN` ausente — gateway usa o fallback `MAPBOX_ACCESS_TOKEN` (`index.ts:30`) |
| `lalamove-v2-rotation` | `sk.` | `tokens:write`, `tokens:read` | Rotação automática (edge `geo-admin`, etapa 9) | não cadastrado (`MAPBOX_TOKENS_API_TOKEN` ausente) — rotação automática não habilitada |

**`allowedUrls` do `pk.`:** `https://lalamove-v2.vercel.app`, `https://lalamove-v2-*.vercel.app`, domínio de produção, `http://localhost:*`.

### Por que o navegador usa `pk.` fixo e não `tk.` (etapa 10 do plano)

Avaliado e **descartado**. O `pk.` é público por construção: ele vai no `access_token` de cada requisição de tile e os scopes são só de leitura de estilo. Um `tk.` de 1 h não esconde nada que o DevTools não mostre hoje, e em troca custaria uma chamada à Tokens API por usuário por hora (limite de 100/min, o mesmo da rotação da etapa 9), um cache que morre a cada cold start da edge e mais um jeito de o mapa abrir em branco para o operador. O risco real de vazamento está no `sk.`, que nunca sai do servidor — é esse que a etapa 9 rotaciona.

## Secrets (etapa 4)

```
MAPBOX_ACCESS_TOKEN       # presente — get-mapbox-token e fallback do geo-gateway
MAPBOX_SERVER_TOKEN       # AUSENTE no projeto (19/12/2026) — geo-gateway cai no fallback acima
MAPBOX_TOKENS_API_TOKEN   # AUSENTE — rotação automática (etapa 9) não habilitada
MAPBOX_USERNAME           # AUSENTE no projeto (19/12/2026)
```

Setar via: `supabase secrets set MAPBOX_SERVER_TOKEN=<valor> --project-ref iecgydonctmabiijadsf`

## O que pode e não pode (Termos de Uso — etapa 8)

- **Geocoding temporário** (`permanent=false`): **não pode ser retido**; só pode ser exibido junto com um mapa Mapbox na mesma sessão. Nunca salvar em `lalamove_orders` ou `lalamove_stops`.
- **Geocoding permanente** (`permanent=true`): pode ser persistido (US$ 5/1k, sem faixa grátis). Usar **somente** quando a Lalamove não retornar coordenadas na cotação.
- **Fonte da verdade de coordenadas:** `stops[].coordinates` da resposta da cotação Lalamove (`geocode_provider='lalamove'`). Mapbox temporário é só para sugestão visual.
- **Atribuição obrigatória:** "© Mapbox © OpenStreetMap" visível no mapa e em qualquer imagem estática exportada.
- **Search Box:** resultados válidos apenas dentro da sessão (`session_token`); proibido fora de um mapa Mapbox.

## Estado do código (21/11/2026)

| Componente | Arquivo | Estado |
|---|---|---|
| Token front | `supabase/functions/get-mapbox-token/index.ts` | ✅ `verify_jwt=true` declarado no `config.toml` |
| ~~proxy antigo~~ | ~~`supabase/functions/mapbox-proxy/index.ts`~~ | ✅ **removida na etapa 61** — todo o tráfego passa pelo `geo-gateway` |
| Gateway novo | `supabase/functions/geo-gateway/` | ✅ implementado em `main` (`index.ts`, `resolver.ts`, `polyline.ts`, `metering.ts`, `providers/mapbox.ts`, `providers/google.ts`, testes) |
| Provedor Google | `supabase/functions/geo-gateway/providers/google.ts` (`supports` :58-64) | ✅ implementado para `autocomplete`, `geocode`, `reverse`, `route`, `matrix`, `static`; `getProvider()` devolve `google` (`index.ts:110-113`); `provider-status` devolve `implemented: true` para os dois provedores (`index.ts:241`). `snap`/`isochrone`/`optimization`/`tilequery` continuam só Mapbox |
| Hook front | `src/hooks/useGeo.ts` (`useMapbox.ts` é barrel `@deprecated`) | ✅ fala com o `geo-gateway` (etapa 60) |
| Health check | `supabase/functions/check-external-api/index.ts` | ✅ testa Mapbox v6 (`permanent=false`) e Google v4, devolve latência/SKU/req-min (etapa 67) |
| Seletor visual | `src/pages/MapsSettingsPage.tsx` | ✅ lê e grava `geo_settings`; modo `auto`, painel de uso, matriz de paridade, escrita só admin |
| Seletor do usuário | `src/hooks/useMapSettings.ts` + `useMapProviderPolicy.ts` | ✅ preferência visual em localStorage, **filtrada** por `geo_settings.tiles` (etapa 66) |
| Sessão do Search Box | `src/hooks/useGeoSearch.ts` | ✅ token renovado aos **170 s** (janela de 180 s do Mapbox) e ao limpar o campo (etapa 37) |
| Falha de busca no formulário | `src/components/orders/AddressAutocomplete.tsx` | ✅ separa **429/orçamento** de **falha de rede**, oferece "usar o endereço como digitado" e sugere número/CEP no vazio (etapa 40) |
| Endereços frequentes | `src/hooks/useGeoSearch.ts` (`useFrequentAddresses`) | ✅ lista endereços já geocodificados em `lalamove_orders` antes de chamar o provedor — custo zero (etapa 41) |

## Estilo do mapa (etapa 59)

**Decisão: manter `dark-v11` (painel) e `satellite-streets-v12` (rastreio). Não migrar para o Mapbox Standard.**

Motivo: o Standard é o mesmo SKU (`map_load`) — o custo por carregamento não muda, então a troca não paga o risco de reescrever camadas customizadas (`mapLayers.ts`, `markerFactories.ts`), que hoje dependem dos estilos fixos. Reavaliar só se houver demanda visual explícita; ver também a etapa 100 (itens "para depois").

## Drill de troca Google→Mapbox (etapa 72)

Roteiro e o que está realmente verificado. **Estado (19/12/2026): passos 1 e 4–6 EXECUTADOS em produção (2026-11-22); a pré-condição do Google foi cumprida no código; os passos 2, 3 e 7 seguem NÃO VERIFICADOS em execução (dependem de sessão real de usuário `manager`/`admin`) e a troca real com entrega ativa ainda não foi rodada.**

**Pré-condição (Google implementado) — cumprida em `main`:** `supabase/functions/geo-gateway/providers/google.ts:58-64` declara `supports` para `autocomplete`, `geocode`, `reverse`, `route`, `matrix`, `static`; `getProvider()` devolve `google` (`geo-gateway/index.ts:110-113`); `provider-status` devolve `implemented: true` para `mapbox` e `google` (`index.ts:239-242`); o secret `GOOGLE_MAPS_SERVER_KEY` está presente no projeto Supabase e há chamadas `google` registradas em `geo_usage` desde 2026-11-22. **Produção (19/12/2026):** todas as funções estão com `provider='mapbox'`; `fallback_provider='mapbox'` em autocomplete, geocode, reverse, route, matrix, static e snap; `fallback_provider='google'` em tiles; fallback vazio em isochrone/optimization/tilequery; `validate` desligado.

| Passo | O que fazer | Esperado | Status |
|---|---|---|---|
| 1 | `geo-gateway` action `provider-status` | `mapbox.configured=true`, `google.implemented=true` | ✅ verificado no código (`index.ts:239-242`); resposta HTTP real com JWT de admin NÃO VERIFICADA |
| 2 | `/settings/maps` com usuário `manager` | troca desabilitada + aviso "modo leitura" | ✅ implementado (etapa 71); NÃO VERIFICADO em execução |
| 3 | `/settings/maps` com usuário `admin` | troca habilitada | ✅ implementado (etapa 71); NÃO VERIFICADO em execução |
| 4 | Trocar `route` para `off` **e anular `fallback_provider`** e salvar | `resolve()` lança 503 "Função route está desligada" | ✅ EXECUTADO em produção 2026-11-22 01:15 UTC: job `route_plan` voltou `skipped` com `GEO_UNAVAILABLE` / "Função route está desligada em geo_settings" |
| 4b | Trocar `route` para `off` mantendo `fallback_provider='mapbox'` | rota continua sendo calculada pelo fallback | ✅ EXECUTADO: 2 jobs `COMPLETED` com rota — **não é bug**, `tryOne(primary) ?? tryOne(fallback)` (`resolver.ts:120`). `off` só desliga de fato com o fallback nulo |
| 5 | Voltar `route` para `mapbox` | ETA/traçado voltam em ≤ 60 s (TTL do `resolver`) | ✅ EXECUTADO: após restaurar, `route_plan` voltou `planned` com 205 pontos, 5563 m, 817 s; `geo_usage` de `route/directions` incrementou 45→46 (chamada real cobrada) |
| 6 | Conferir `audit_log` | linha `resource_type='geo_settings'` com antes/depois | ✅ EXECUTADO: 3 linhas `UPDATE` registradas com `before`/`after` completos (`provider` e `fallback_provider`) |
| 7 | Escolher `google` em qualquer função suportada (autocomplete, geocode, reverse, route, matrix, static) | seleção habilitada na UI quando `provider-status` devolve `implemented: true` (`useMapsSettingsController.ts:79` → `GeoFunctionMatrix.tsx:76`) | ✅ código pronto; NÃO VERIFICADO em execução com usuário real. `snap`, `isochrone`, `optimization` e `tilequery` continuam desabilitados para Google (`constantes.ts:31-45`) |

**Tempo esperado do ciclo de troca:** ≤ 60 s, sem deploy (TTL do `resolver`).
**Incidentes:** nenhum. O drill de 2026-11-22 deixou `geo_settings.route` em `off` por ~4 min e foi restaurado para `mapbox`/`mapbox`; nenhuma rota foi perdida (os jobs do período rodaram pelo fallback).

**Para fechar a etapa 72:** (a) rodar os passos 2, 3 e 7 com um usuário real e preencher a coluna de resultado; (b) executar a troca real Google→Mapbox (e volta) com uma entrega ativa e conferir ETA/traçado no painel.

## Cobertura BR do Search Box (etapa 36) — MEDIDO em 2026-11-22

Critério de aceite: ≥ 90 % dos endereços com `accuracy ∈ {rooftop, parcel, point}` e distância ≤ 50 m do controle.

**Resultado: REPROVADO.** 30/50 endereços (60 %) em Curitiba, São Paulo e Goiânia
(`scripts/geo/enderecos.sample.csv`, 50 sessões Search Box consumidas, custo US$ 0,00).

| Cidade | Aprovação | Padrão observado |
|---|---|---|
| São Paulo | 11/11 (100 %) | `rooftop`/`point`, desvio 0 m |
| Curitiba | ~40 % | misto `point`/`interpolated` |
| Goiânia | ~20 % | quase tudo `interpolated` |

### Etapa 22 (fallback Geocoding v6) — DESCARTADA por medição

O script mede **os dois modos no mesmo dataset**, colunas `Search Box accuracy` e `Geocoding v6 accuracy`:

| Modo | Aprovação | d(SB, v6) |
|---|---|---|
| Search Box (`searchbox/v1/suggest` + `retrieve`) | 30/50 (60 %) | — |
| Geocoding v6 (`geocode/v6/forward?autocomplete=true`) | 30/50 (60 %) | **0 m em 50/50** |

Conclusão: **implementar `mapbox_mode='geocoding'` não muda nada** — os dois modos devolvem
exatamente as mesmas coordenadas com a mesma classe de acurácia. A flag `mapbox_mode` nunca foi
implementada no `geo-gateway` e **não deve ser**: não há ganho a capturar.

### Risco adicional não capturado pela métrica de accuracy

Reexecução independente em 2026-11-22 via `geo-gateway` (não o script direto — mesmo dataset,
`invoke_edge_function` nas actions `autocomplete`/`place-details`/`geocode`) deu 26/50 (52 %), perto
do 60 % acima; a diferença é esperada (caminho diferente: edge function com cache/rate-guard vs
chamada direta à API). Mais importante que o número: ao conferir manualmente endereço por endereço
(não só a classe de `accuracy`), **6 dos 50 vieram com rua ou cidade totalmente diferente da
pedida**, com confiança `high`/`medium` — não é imprecisão, é resposta errada, e o Geocoding v6
concordou com o mesmo erro nos casos reconferidos (os dois caem na mesma armadilha, não é só
cobertura esparsa):

| # | Endereço pedido | Resposta devolvida |
|---|---|---|
| 21 | Rua Carlos de Carvalho, Curitiba/PR | Rua em Cascavel/PR (~340 km) |
| 26 | Rua Rocha Pombo, Colombo/PR | Rua em Campo Mourão/PR (~350 km) |
| 28 | Rua Doutor Pedrosa, Pinhais/PR | "Avenida Pinhais" em Vitorino/PR (rua E cidade erradas) |
| 29 | Avenida das Américas, Araucária/PR | Fazenda Rio Grande/PR |
| 30 | Rua Benjamin Constant, Campo Largo/PR | Siqueira Campos/PR |
| 50 | Rua 7, Aparecida de Goiânia/GO | POI (nome de empresa), rua errada |

Implicação operacional: se a seleção do autocomplete for aceita sem conferência visual no mapa (ou
sem o motorista notar), o pedido grava coordenada de outra cidade. Qualquer decisão de M1 que só
olhe para a % de `accuracy` aceitável subestima o risco real — vale manter confirmação visual no
mapa antes de salvar o endereço enquanto a cobertura ficar abaixo de 90 %, mesmo depois de enriquecer
a base com CEP real do Bitrix24.

O gap de cobertura é de **dados** (a malha de numeração da Mapbox para Goiânia e parte de Curitiba é
interpolada), não de endpoint. Caminhos efetivos, em ordem de custo:

1. Enriquecer a base de entrada (o CSV é amostra genérica; a lista real vem do Bitrix24 com CEP).
   Com CEP, o `structured` do Geocoding v6 sobe de `interpolated` para `rooftop`.
2. Google Geocoding v4 (etapa 94) como `fallback_provider` para `autocomplete` — **capacidade disponível, mas
   não configurada em produção**: `GOOGLE_MAPS_SERVER_KEY` existe no projeto Supabase e
   `providers/google.ts` implementa `autocomplete`/`geocode`/`reverse`/`route`/`matrix`/`static`, então
   `provider-status` mostra `google configured=true` e `implemented=true`; porém `geo_settings` está com
   `provider='mapbox'` e `fallback_provider='mapbox'` em autocomplete/geocode/reverse (19/12/2026) — nenhum
   failover para o Google está armado hoje. O caminho foi exercitado em produção em 2026-11-22 (geocode Google
   devolvendo `precision=exact`; `geo_usage` com 5 `places_autocomplete_request` + 1 `place_details_essentials`).
   O que falta não é a chave: é armazenar o Google como fallback e medir se ele erra nos mesmos 6 casos que a
   Mapbox erra — o doc registra que nos casos reconferidos ele erra igual.
3. Pedir correção da malha à Mapbox para os eixos críticos.

Regenerar a medição: `MAPBOX_SERVER_TOKEN=<pk|sk> deno run --allow-net --allow-env --allow-read scripts/geo/searchbox-coverage.ts scripts/geo/enderecos.sample.csv`

## Estado real da camada geo (medido em 2026-11-22; secrets e settings reconferidos em 2026-12-19)

| Item | Valor observado |
|---|---|
| Conta Mapbox | `promobrindes` |
| `MAPBOX_SERVER_TOKEN` (`sk.`) | **ausente** na lista de secrets do projeto Supabase (19/12/2026). O gateway cai no fallback `MAPBOX_ACCESS_TOKEN` (`geo-gateway/index.ts:30`), e o token configurado funciona para servidor: `geo_usage` registrou 245 sessões Search Box em 19/12/2026 e 412 em 18/12/2026. Um token `sk.` válido para Directions foi confirmado no arquivo de credenciais em 19/12/2026 (ver "Paridade ETA") |
| Provedor padrão por função | `mapbox` em todas em produção (19/12/2026); `validate` desligado. Fallback: `mapbox` em autocomplete, geocode, reverse, route, matrix, static e snap; `google` em tiles; vazio em isochrone/optimization/tilequery |
| Google | `GOOGLE_MAPS_SERVER_KEY` **presente** na lista de secrets do projeto (19/12/2026); `providers/google.ts` implementado para 6 funções; `provider-status` devolve `implemented: true` para Mapbox e Google (`index.ts:241`); `geo_usage` tem chamadas Google de 2026-11-22 (5 `places_autocomplete_request` + 1 `place_details_essentials`) |
| Único caminho de código do front | `geo-gateway` (o `mapbox-proxy` ficou sem chamador após a etapa 60/61) |

> A lista de secrets do projeto foi lida pela Management API (`GET /v1/projects/{ref}/secrets`), que devolve
> apenas nome e hash — nunca o valor. Os testes de API deste documento leram as chaves do arquivo local de
> credenciais, não desse endpoint.

### Custo real × estimativa (30 dias até 2026-11-22, `geo_usage`)

| Provedor | Função | SKU | Chamadas | US$ |
|---|---|---|---|---|
| mapbox | route | directions | 64 | 0,000000 |
| mapbox | tiles | map_load | 35 | 0,000000 |
| mapbox | matrix | matrix | 4 | 0,000000 |
| mapbox | geocode | geocoding_temporary | 3 | 0,000000 |
| mapbox | geocode | geocoding_permanent | 2 | 0,000000 |
| mapbox | autocomplete | searchbox_session | 2 | 0,000000 |
| google | tiles | dynamic_maps | 1 | 0,000000 |
| mapbox | reverse | geocoding_temporary | 1 | 0,000000 |
| mapbox | static | static_image | 1 | 0,000000 |
| **Total** | | | **113** | **0,000000** |

Todas as funções estão dentro da cota gratuita. A tabela de custo estimado abaixo segue
válida como projeção para o regime de 30 pedidos/dia.

### Retenção de coordenada (verificado)

Query de aceite (deve devolver **0 linhas** enquanto o geocoding Mapbox usado for temporário, `permanent=false`):

```sql
SELECT geocode_provider, count(*) FROM public.lalamove_orders
 WHERE geocode_provider ILIKE '%mapbox%' GROUP BY 1;
SELECT geocode_precision, count(*) FROM public.lalamove_stops
 WHERE geocode_precision ILIKE '%mapbox%' GROUP BY 1;
```

Resultado em produção em 19/12/2026: `lalamove_orders` tem 50 linhas e todas com `geocode_provider IS NULL`;
`lalamove_stops` está vazia — **0 coordenadas Mapbox persistidas**, como exige o termo de uso do Mapbox.
(`lalamove_orders.geocode_provider` não tem valor 'mapbox' nem 'lalamove' nos dados atuais; a coordenada gravada
nos pedidos reais vem da cotação Lalamove.)

Antes da correção MB-039, `SELECT count(*) FROM lalamove_orders WHERE geocode_provider = 'mapbox'` também dava
**0**; a query acima separa por prefixo e cobre também `lalamove_stops`.

## Custo estimado em regime (30 pedidos/dia ≈ 900/mês)

| SKU | Est./mês | Grátis | Custo |
|---|---|---|---|
| Map loads | ≤ 1.800 | 50.000 | US$ 0 |
| Directions | ≤ 900 | 100.000 | US$ 0 |
| Matrix elements | ≤ 63.000 | 100.000 | US$ 0 |
| Map Matching | ≤ 9.000 | 100.000 | US$ 0 |
| Static Images | ≤ 900 | 50.000 | US$ 0 |
| Search Box sessions | ≤ 900 | 2.500 | US$ 0 |
| **Total** | | | **US$ 0** |

Break-even: ~80 pedidos/dia → Search Box ultrapassa 2.500 sessões/mês (US$ 11,50/1k adicional).
Acima desse volume o modo `auto` deve desviar autocomplete para Google (US$ 2,83/1k) ou Geocoding v6 (100k grátis).

## Paridade ETA Google × Mapbox (etapa 51) — MEDIDO em 2026-12-19

Critério do script (`scripts/geo/eta-parity.ts`): cada par é "dentro" se `|Δ| ≤ 20 %` do ETA do Google;
veredito **APROVADO** exige ≥ 80 % dos pares comparáveis dentro da faixa. Execução:
`MAPBOX_SERVER_TOKEN=<sk> GOOGLE_MAPS_SERVER_KEY=<chave> deno run --allow-net --allow-env --allow-read scripts/geo/eta-parity.ts`
(Directions `driving-traffic` do Mapbox × `computeRoutes` Google `TRAFFIC_AWARE`).

**Resultado: REPROVADO — 15/20 pares dentro de 20 % (75,0 %); 20/20 comparáveis.**
O Mapbox subestimou o ETA em 19 dos 20 pares (Δ entre **−47,5 %** e **+7,7 %**).

| Par | Mapbox (s) | Google (s) | Δ (s) | Δ (%) | ≤20% |
|---|---|---|---|---|---|
| Centro -> Batel | 235 | 448 | -213 | -47.5 | não |
| Centro -> Agua Verde | 549 | 751 | -202 | -26.9 | não |
| Centro -> Barreirinha | 619 | 746 | -127 | -17.0 | sim |
| Batel -> Pinheiros | 686 | 795 | -109 | -13.7 | sim |
| Pinheiros -> Portao | 674 | 810 | -136 | -16.8 | sim |
| Portao -> CIC | 731 | 824 | -93 | -11.3 | sim |
| CIC -> Centro | 1327 | 1437 | -110 | -7.7 | sim |
| Barreirinha -> Centro | 872 | 882 | -10 | -1.1 | sim |
| Centro -> Novo Mundo | 1075 | 1478 | -403 | -27.3 | não |
| Novo Mundo -> Batel | 1139 | 1212 | -73 | -6.0 | sim |
| Batel -> Santa Felicidade | 1066 | 990 | 76 | 7.7 | sim |
| Santa Felicidade -> Centro | 770 | 803 | -33 | -4.1 | sim |
| Centro -> Boqueirao | 1078 | 1374 | -296 | -21.5 | não |
| Boqueirao -> Pinheiros | 1499 | 1727 | -228 | -13.2 | sim |
| Pinheiros -> CIC | 630 | 641 | -11 | -1.7 | sim |
| CIC -> Novo Mundo | 716 | 946 | -230 | -24.3 | não |
| Portao -> Centro | 834 | 916 | -82 | -9.0 | sim |
| Centro -> Juveve | 521 | 551 | -30 | -5.4 | sim |
| Juveve -> Barreirinha | 1004 | 1074 | -70 | -6.5 | sim |
| Barreirinha -> Pinheiros | 751 | 783 | -32 | -4.1 | sim |

**Veredito do script:** REPROVADO — `mantenha eta_provider='google' ou restrinja o Mapbox a driving (sem trânsito)`.

Implicação: `active_tracking.eta_provider` é gravado com o provedor que calculou a rota
(`job-worker/index.ts:1253` usa `'mapbox'` como padrão) e a configuração de produção está com `route` e `matrix`
em `mapbox` (fallback `mapbox`). **Trocar ETA para o Google ou restringir o Mapbox a `driving` é decisão pendente
do dono** — a medição fecha a etapa 51, mas a troca de provedor não foi feita.

> Nota operacional (19/12/2026): a primeira tentativa de rodar o script leu as chaves pela Management API de
> secrets, que devolve **hash** (64 hex), não o valor — as duas APIs responderam 401/400 e o script deu
> "0/20 comparáveis". Rodar sempre com o valor real das chaves.
> `MAPBOX_SERVER_TOKEN` continua ausente na lista de secrets do projeto (o gateway usa o fallback
> `MAPBOX_ACCESS_TOKEN`, que funciona para servidor — ver "Estado real").

## Decisões de arquitetura (M1–M10)

Ver `claude/mapbox-x-lalamove-v2-plano-100-etapas-2026-11-21.md` seção "Decisões embutidas".

> **Atenção (item 832, 2026-12-17):** esse arquivo é um plano **histórico** de 21/11 com 114 caixas `[ ]`
> nunca marcadas. Ele não é checklist pendente — o que foi implementado está no código e o que falta está
> em `docs/auditorias/orfaos-e-pendencias-2026-12-14/itens.csv`.

## Decisões registradas (sem implementação — etapas 10, 50, 59, 79)

- **Etapa 10 — token temporário (`tk.`):** não implementar agora. `get-mapbox-token` continua devolvendo o `pk.` fixo. Um `tk.` (Tokens API, expira em 1h) reduziria exposição, mas custaria 1 chamada à Tokens API por renovação por usuário contra um limite de 100 req/min — com o volume atual (uso interno, poucos usuários simultâneos) o ganho de segurança não paga a complexidade/latência extra. Reavaliar se o `pk.` vazar de novo.
- **Etapa 50 — trânsito futuro (`depart_at`, BETA):** não usar. Exige cadastro especial na Mapbox sem data de GA garantida. O ETA já é coberto em tempo real pela Matrix `driving-traffic` (etapa 46); não há hoje caso de uso para prever ETA de uma partida futura.
- **Etapa 59 — estilo do mapa:** manter `dark-v11` (`LiveMap`) e `streets-v12`/`satellite-streets-v12` (demais telas) como estão. Mapbox Standard usa o mesmo SKU de map load — trocar não mudaria custo —, mas exigiria revalidar a legibilidade dos overlays customizados (`mapLayers.ts`: rota, geofence, marcadores) no estilo novo. Fica para quando houver demanda visual explícita.
- **Etapa 79 — dependências:** confirmado em `package.json` — só `mapbox-gl` e `@types/mapbox-gl`, nenhum `@mapbox/search-js-*` ou `@mapbox/mapbox-sdk`. Toda chamada de API passa pelo `geo-gateway` no servidor, então o SDK JS da Mapbox (que embutiria o token no bundle do front) não é necessário.
- **Etapa 18 — trigger de geofence agnóstico de provedor:** confirmado lendo `public.geo_evaluate_tracking()` (`supabase/migrations/20261122130100_geo_foundation.sql:389-531`) — a função só lê `active_tracking`, `lalamove_orders`, `lalamove_stops` e `geo_defaults`, e só calcula distância/ETA (`geo_haversine_m`, `geo_point_to_polyline_m`); nenhuma referência a `provider`, `geocode_provider`, `eta_provider` ou `route_provider` em toda a função. Trocar o provedor Mapbox↔Google não exige mudança no trigger.
- **Etapa 71 — permissões e auditoria da tela "Mapas & Custos":** já cobertas pela PR #118, sem código adicional necessário. Confirmado em `supabase/migrations/20261122130100_geo_foundation.sql:568-575`: a policy `geo_settings_admin_all` restringe `INSERT/UPDATE/DELETE` em `geo_settings` a `public.has_role(auth.uid(), 'admin')` (leitura liberada a qualquer autenticado via `geo_settings_read_authenticated`); e `geo_audit_config()` (mesmo arquivo, logo abaixo) grava antes/depois em `audit_log`. A tela `/settings/maps` da etapa 63 só precisa chamar `update` normal — a 403 para não-admin e a auditoria já vêm do banco.

## Rotação de token (Runbook — etapa 9)

1. Edge `geo-admin` (`action: rotate-mapbox-token`) cria novo `sk.` com os mesmos scopes via `POST /tokens/v2/promobrindes` e devolve o valor **uma única vez** na resposta, além de `revoke_candidate_id`.
2. `supabase secrets set MAPBOX_SERVER_TOKEN=<novo>` (Management API ou painel). O token antigo continua válido — a janela existe para o deploy das edges terminar.
3. Esperar o `deploy-edges.yml` da main passar (o `geo-gateway` é quem usa o token).
4. `action: revoke-mapbox-token` com `token_id=<antigo>` — recusa revogar se sobrar um só `sk.` na conta.

Tudo grava em `audit_log` (`resource_type='mapbox_token'`, só fingerprints). Testar com `dry_run: true` antes: devolve o que seria criado e qual token seria revogado, sem chamar a API.

Se `revoke_candidate_id` vier `null`, há mais de um `sk.` e o Tokens API não revela qual é o atual (a listagem não devolve o valor): revogar à mão no painel, escolhendo pelo campo `note`.

Em emergência (token vazado): acessar mapbox.com/account/access-tokens → revogar imediatamente → executar rotação manual → atualizar secret no Supabase.
