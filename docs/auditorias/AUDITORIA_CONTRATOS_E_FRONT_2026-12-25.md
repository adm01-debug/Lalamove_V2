# Auditoria de contratos das Edge Functions e do front-end — 25/12/2026

Varredura em sete dimensões, cada achado relido por um verificador independente com instrução de refutar.
**48 confirmados, 22 refutados.** Severidade é impacto de negócio (entrega, cobrança, dado de motorista,
acesso), não gravidade teórica — por isso vários achados foram rebaixados na verificação.

Baseline medida antes de qualquer alteração: `deno test` do conjunto de edges do CI com **1833 passed, 0 failed**,
`node scripts/ci/check-edge-contracts.mjs` com `OK — 35 edges, 29 contratos no registro, nenhum orfao`.

## O estado dos contratos: o que já existia

O que o pedido descrevia como a construir **já está no repositório e passando** — vale registrar para não ser refeito:

| Item pedido | Onde está | Evidência |
| --- | --- | --- |
| Schemas Zod por endpoint | `_shared/schemas.ts`, `CONTRACT_REGISTRY` | 29 contratos, v1 e v2 cada |
| Nenhum endpoint sem validação | `scripts/ci/check-edge-contracts.mjs` | `35 edges, 29 contratos, nenhum orfao`; 6 dispensas com motivo escrito |
| Formato único de erro 422 | `_shared/contract.ts` (`buildErrorBody`, `ERROR_CODES`) | `{error:{code,message,fields},meta}` |
| Casos de campo ausente / tipo errado / valor vazio | `_shared/contract.test.ts` | um caso por contrato, gerado sobre o registro |
| Versionamento v1/v2 com retrocompatibilidade | `_shared/contract.ts` + teste de superset | `payload v1 válido continua válido em v2` por contrato |
| Deprecação sinalizada | `deprecationNotice`, headers `Warning`/`Sunset` | `meta.deprecation` só em v1 |
| Contrato publicado | `docs/API_CONTRACTS.md`, OpenAPI gerada | teste confere o YAML contra o registro |

Os 48 achados abaixo são as **frestas** dessa estrutura, não a ausência dela.

## Decisões que são do dono (não dá para resolver sem ele)

### 1. O sunset da versão v1 cai em 31/12/2026 — faltam 6 dias

`DEPRECATION_SCHEDULE.v1.sunsetDate = "2026-12-31"` (`_shared/contract.ts:47`) e **v1 continua sendo a
`DEFAULT_VERSION`** (`contract.ts:20`). Medição de produção já registrada em `docs/API_CONTRACTS.md` (16/12/2026,
30 dias): **47.242 chamadas em v1** contra 2.759 em v2, e o v1 não vem de integrador externo — vem do cron
`invoke_edge` chamando `check-driver-alerts`, `new-device-alert` e `escalate-alerts` a cada 2 minutos, e do
front, que **nunca envia `x-contract-version`** (confirmado nesta auditoria: `grep -rn x-contract-version src/`
não retorna nada).

Nenhum código compara `sunsetDate` com a data corrente, então **nada quebra em 01/01/2027** — o efeito é que
toda resposta passa a anunciar `Sunset` numa data vencida e `Warning` afirmando remoção já ocorrida. O risco
real é o contrário: *seguir* o procedimento de remoção documentado derruba os 21 contratos que o cron usa,
inclusive o alerta de motorista.

Dois caminhos, ambos do dono (registrado em `PENDENCIAS_DOCS_X_REALIDADE_2026-12-05.md`, FE-040/DT-05):

1. **Migrar primeiro** — cron e front passam a mandar `x-contract-version: v2`; só depois `DEFAULT_VERSION`
   vira `v2`. O teste de superset (`payload v1 válido continua válido em v2`, um por contrato) já prova que a
   troca é retrocompatível. Pré-requisito técnico: o preflight de CORS **não aceita** `x-contract-version`
   (`_shared/cors.ts:38`), então hoje o navegador nem conseguiria enviar — é 1 linha, mas mexer no cron
   `invoke_edge` é DDL em produção (regra 8).
2. **Adiar a data** — mover `sunsetDate` para depois da migração. 1 linha, sem efeito em produção.

### 2. Versão de contrato não suportada é servida como v1 em silêncio

`ERROR_CODES.UNSUPPORTED_VERSION` existe e **nunca é emitido**: `resolveContractVersion` devolve
`DEFAULT_VERSION` para qualquer valor que não reconheça (`contract.ts:78`), e há teste fixando isso
(`?v=v99` → v1). Quem pedir `v3` recebe 200 achando que migrou. Corrigir muda o contrato público — cliente que
hoje recebe 200 passaria a receber erro — e por isso não foi tocado nesta sessão.

### 3. Hardening do guard de contratos mexe em CI

`scripts/ci/check-edge-contracts.mjs` cobra *import da camada + chave no registro*, não uso — foi por aí que
`sms-callback` passou com schema registrado e nunca aplicado. Nesta sessão o buraco foi fechado por **teste**
(`contract.test.ts`), que não é arquivo de CI. Endurecer o próprio guard (exigir `getSchema`, e fazer
`leCorpoComoJson` reconhecer `JSON.parse(rawBody)` em duas linhas e parse em módulo irmão, que hoje deixam
`zapp-callback` e `telemetry-csp-report` escaparem do detector) é mudança em `scripts/ci/` e fica aguardando
você, pela regra 8.

## Achados confirmados


### CRÍTICO

**requireRole aceita JWT com assinatura nunca verificada (sub escolhido pelo chamador)** — **corrigido na PR #1759**  
`supabase/functions/_shared/auth.ts:229` · _Segurança_

Confirmado linha a linha. No else de fetchRoleResolution, com getUser() sem usuario e getClaims com erro (assinatura invalida), a guarda da linha 229 so dispara se decoded.sub NAO for string — token forjado com sub de string passa, cai em `userId = sub` (235) e o papel e lido com service_role em user_roles (238-245). decodeJwtPayload (168-179) so faz atob, sem verificar assinatura. A barreira restante e o verify_jwt do gateway, e config.toml:159-160 publica `[functions.evaluate-driver] verify_jwt = false`; evaluate-driver/index.ts:230 chama requireRole(["admin","manager","operator"]) e o unico bypass alternativo e bearer === SUPABASE_SERVICE_ROLE_KEY (224). Conhecido/adivinhado o uuid de um usuario com papel, da para recalcular risco e bloquear motorista sem credencial. auth.test.ts:129-146 usa token `x.<payload>.<btoa("sig")>` (handler devolve 404 na rota de claims, logo claimsResult.error) e crava assertEquals(status, 200) — o comportamento esta fixado como desejado no teste.


### ALTO

**Escolher contato sobrescreve o endereço mas mantém a coordenada do endereço anterior — pedido sai para o ponto errado**  
`src/components/orders/newOrder/useNewOrderForm.ts:119` · _Front (bug/a11y/perf)_

Confirmado linha a linha. `applyContact` (110-130) escreve `pickupAddress`/`deliveryAddress` e NÃO chama `setPickupGeo(null)`/`setDeliveryGeo(null)` — os dois setters existem no mesmo hook (47-52) e só são zerados em `resetForm` (147) e nos handlers do SenderSection (CepQuickFill e onChange do autocomplete). O ContactPicker chega por `onApplyContact={c.applyContact}` (NewOrderFormView.tsx:59/72), sem passar por nenhum dos dois. A cotação usa `stopCoordinates(pickupGeo)` (useOrderSubmission.ts:108-109) e o metadata manda `pickupPlaceId`/`pickupAddressComponents`/`pickupGeocodePrecision` do geo antigo (useOrderSubmission.ts:276-282). Impacto direto em entrega: endereço novo com coordenada velha.

**Duas queries diferentes compartilham a chave ['order-stops', id]: códigos de entrega e provas POD/POP somem do detalhe do pedido**  
`src/components/orders/orderDetail/useOrderActionsController.ts:192` · _Front (bug/a11y/perf)_

Confirmado. Mesma chave, dois shapes: useOrderDetailData.ts:23 `queryKey: ['order-stops', order?.id]` com `.select('*, lalamove_stop_proofs(*)')` → `Stop[]`; useOrderActionsController.ts:192 mesma chave com select estreito mapeado para `EditableStop[]`. Os dois observers coexistem: OrderDetailModal.tsx:21 usa o primeiro e renderiza `<OrderActions>` (linha 55), que usa o segundo. Com `staleTime: 30_000` (App.tsx:168) os dois lados quebram: abrir 'Editar pedido' dentro de 30 s entrega `Stop[]` ao formulário (`stop.stopIndex` undefined → `Parada NaN`, `key={undefined}`, inputs controlados→não-controlados, `updateStop(undefined,...)` e `validateEditOrderStops` rodando sobre shape errado antes do PATCH na Lalamove); depois de 30 s o refetch usa a queryFn da edição e o cache estreito faz DeliveryCodesSection.tsx:47-48 ler `s.lalamove_stop_proofs?.[0]?.delivery_code` → undefined → `if (codes.length === 0) return null`, sumindo códigos de entrega e provas sem erro na tela.

**Criação de pedido sem chave de idempotência: reenvio após falha de rede pode gerar um segundo pedido cobrado**  
`src/components/orders/newOrder/useOrderSubmission.ts:237` · _Front × edge_

Confirmado em todas as pontas: o contrato `order` (schemas.ts:826-893) não tem campo de idempotência e o corpo enviado também não; `submittingRef` é liberado no `finally`; em erro de transporte o `catch` só mostra toast e devolve a tela para 'quoted' (`setStep(backToForm ? 'form' : 'quoted')`), sem informar que o pedido pode existir. A reutilização do mesmo `quotationId` não protege: a edge recota sozinha quando a cotação passa de `QUOTATION_REVALIDATE_AFTER_MS = 4 * 60 * 1000` e, se o preço não mudou, segue direto para `createOrder` com o id novo (index.ts:1671). Não há barreira no banco: a única UNIQUE sobre cotação é `quotation_id text NOT NULL UNIQUE` em 20261217200000_cotacao_persistida.sql:17 (tabela de cotações), e não há nenhuma chave de idempotência em `lalamove_orders`. Janela estreita (resposta perdida + reenvio depois de 4 min + preço igual), mas o resultado é dois pedidos pagos na Lalamove — impacto direto em cobrança; mantenho alto.

**send-notification não tem gate de papel** — _aguardando correção_  
`supabase/functions/send-notification/index.ts:151` · _Segurança_

Confirmado: a edge não chama `requireRole` nem `requireCronCaller` em nenhum ponto; o único uso de identidade é
`isServiceRoleCaller`, e só para decidir escalonamento e destinatário ad-hoc. As edges irmãs com o mesmo poder
estão fechadas (`job-worker/index.ts:1373` usa `requireCronCaller`; `test-notification/index.ts:69` usa
`requireRole(req, ["admin","manager"])`). O próprio comentário de `escalation.ts:4-5` registra que o
`verify_jwt` desta edge aceita sessão comum.

Efeito para o negócio: disparo de mensagem a motorista/cliente e o custo de envio ficam ao alcance do papel mais
baixo com sessão válida. **Repositório é público — o detalhe do vetor fica fora deste documento até a correção.**
Correção proposta: o mesmo gate das irmãs (service_role **ou** papel operator+), checado antes de qualquer
envio. É o primeiro item dos próximos passos.

### MÉDIO

**zapp-callback: dispensa do contrato não se auto-revoga — edge lê corpo JSON e grava no banco sem schema**  
`scripts/ci/check-edge-contracts.mjs:70` · _Contrato aplicado_

Reproduzido: importando o guard e rodando leCorpoComoJson sobre zapp-callback/index.ts o retorno é false, porque o regex exige JSON.parse e req.text() na MESMA expressão e a edge separa em duas linhas (rawBody = await req.text() / JSON.parse(rawBody)). A dispensa fica de pé e `node scripts/ci/check-edge-contracts.mjs` sai 0 com 'nenhum orfao'. A edge realmente lê campo de negócio do corpo e grava: parseCallback(payload) decide o insert em notification_messages e em notification_optouts, e payload.from vira senderPhone. Rebaixei de alto para medio: o corpo é autenticado por HMAC (verifyCallbackSignature roda ANTES do parse e devolve 401), então nenhum chamador anônimo alcança os INSERTs — o defeito é o mecanismo de auto-revogação prometido no próprio guard não funcionar, não um caminho aberto de escrita.

**trackContractUsage grava no banco antes do gate em edges públicas sem rate limit**  
`supabase/functions/new-device-alert/index.ts:47` · _Contrato aplicado_

Confirmado nas duas edges. Em new-device-alert o trackContractUsage é a primeira coisa depois do resolveContractVersion, antes até do parseJsonBody, e a verificação do JWT do dono (supabaseAuth.auth.getUser()) só vem ~57 linhas depois; a edge é verify_jwt = false (inventario/estado/edges.json lista new-device-alert em verify_jwt_false_no_config) e não há limitador no arquivo. Em password-reset-request o track está na linha seguinte ao resolveContractVersion e os limitadores acceptIp/acceptEmail só rodam depois da validação do schema. E telemetry.ts realmente dispara a RPC increment_contract_usage em fire-and-forget. Mantive medio: é escrita no banco de produção disparável por chamador anônimo, um round-trip por requisição sem teto — risco de custo/disponibilidade, não de vazamento ou de dado errado.

**mcp-query carimba toda resposta como v1 (depreciada), ignorando a versão negociada** — **corrigido na PR #1761**  
`supabase/functions/mcp-query/index.ts:78` · _Formato de erro_

Confirmado linha a linha: o helper resolve a versão só com `req` (linha 85) e nenhuma das 7 chamadas passa o 3º argumento (142, 148, 163, 175, 178, 233, 236). DEFAULT_VERSION='v1' (contract.ts:20) e DEPRECATED_VERSIONS=['v1'] (contract.ts:41); jsonResponse escreve Warning/Sunset/Deprecation/Link quando a versão é depreciada (contract.ts:253-272). Logo o cliente que manda `x-contract-version: v2` recebe `x-contract-version: v1` + aviso de sunset — contradiz o próprio comentário 'Etapa 35: o 200 também leva x-contract-version'. Severidade rebaixada de alto para médio: a edge é introspecção de banco restrita a admin/concessão de diagnóstico (RPC can_run_db_diagnostics), não toca pedido, cobrança nem dado de motorista; o 422 de contrato sai certo via errorResponse.

**test-notification responde 403/500 sem a chave `error`: o front perde o motivo** — **corrigido na PR #1761**  
`supabase/functions/test-notification/index.ts:86` · _Formato de erro_

Confirmado nos dois lados. A edge devolve `{ success: false, message }` no 403 de destinatário não autorizado (linha 86) e no 500 (linha 127) — sem `error`, então parseEdgeError devolve null (edge-error.ts:36-38 exige `body.error`). E o hook nem chega a chamar o parser: lança `new Error(error.message)` em cima do FunctionsHttpError, ou seja, o operador lê 'Edge Function returned a non-2xx status code' em vez de 'destinatário não autorizado'. Note que o caminho `{ success:false }` com 200 (default do switch) É mostrado corretamente pelo onSuccess — a perda vale só para 403/500/422. Severidade mantida em médio e não alto: é a tela de teste de canais de notificação (diagnóstico), não bloqueia entrega de pedido nem cobrança, mas cega o operador justamente quando o alerta real falharia.

**external-db-bridge devolve 422 com o erro cru do PostgREST dentro do corpo de sucesso** — **corrigido na PR #1761**  
`supabase/functions/external-db-bridge/index.ts:329` · _Formato de erro_

Confirmado inteiro, inclusive a origem da string: executeExternalQuery devolve `error: error?.message || null` do PostgREST (index.ts:136, 168, 180, 198, 214) e o mesmo objeto `{ data, count, error, telemetry }` do caminho feliz é devolvido com status 422 quando há erro (index.ts:316-333). O cliente não distingue isso do 422 de validação que a própria edge emite certo na linha 269 via errorResponse, e o catch externo (335-348) de fato já faz o certo com buildErrorBody(INTERNAL_ERROR) — a inconsistência é só neste ramo. Severidade mantida em médio: a bridge lê cadastro de clientes/empresas/transportadores, então um erro de banco externo vira 'falha de validação' no monitoramento e a mensagem do PostgREST (coluna, constraint, relation) vai para o chamador, ao contrário da política explícita da Etapa 36 adotada nas outras edges.

**Kill-switch `realtime_map_updates` não desliga nada: o canal Realtime abre sempre e o selo 'Polling 10s' mente**  
`src/pages/LiveMapPage.tsx:76` · _Front (bug/a11y/perf)_

Confirmado. `realtimeEnabled` só tem 2 ocorrências: a leitura em :76 e o selo em :195-197. A assinatura em :151 chama `assinarActiveDeliveries((linhas) => {...})` sem flag, e `assinarActiveDeliveries` abre `.channel(uniqueTopic('live-map-tracking')).subscribe(...)` incondicionalmente (activeDeliveries.ts:205-215). Os intervalos reais são 30 s (`REDE_SEGURANCA_MS`, :93) e 15 s com canal caído (:102) — não existe 10 s em lugar nenhum, então o selo e a mensagem de :82 informam intervalo errado. Mantido médio: o kill-switch de produto não protege nada quando for preciso desligar Realtime.

**Action `v3-keys-status` não existe no contrato de `lalamove-uapi`: a tela de chaves v3 sempre responde 422**  
`src/lib/lalamove-api.ts:181` · _Front × edge_

Confirmado estaticamente. A união `lalamoveUapiV1` é `z.discriminatedUnion("action", [...])` e vai de `set-token` a `bulk-import` sem nenhum membro `v3-keys-status`; `getSchema` devolve essa união (schemas.ts:1163) e `validateContract` faz `schema.safeParse(input)` → 422 antes do `if (action === 'v3-keys-status')` em index.ts:932. O `grep` confirma que o literal só existe no front (lalamove-api.ts:181, useLalamove.ts:141), no handler (index.ts:932, :1178) e num comentário do gateway — não aparece em schemas.ts nem no espelho src/contracts/schemas.generated.ts. O hook é consumido por duas telas reais (LalamoveSettingsPage.tsx:35 e LalamoveV3Explorer.tsx:101), e o front converte o erro em `configured:false` silenciosamente. Severidade rebaixada de crítico para médio: o efeito é um painel administrativo que sempre informa 'chaves não configuradas' (podendo levar a rotação desnecessária de secrets), sem impacto em entrega, cobrança ou dado de motorista. Não consegui rodar a prova dinâmica (não há node_modules: `vitest` não instalado), então a confirmação é por leitura do código.

**Ações do detalhe do pedido relançam o erro cru, enquanto o cancelamento no mesmo arquivo traduz o corpo da edge**  
`src/components/orders/orderDetail/useOrderActionsController.ts:77` · _Front × edge_

Confirmado e com caminho de falha concreto, não só de contrato: `lalamove-api` exige papel `manager` para `change-driver`, `priority-fee` e `fetch-orders-bulk` (index.ts:1499-1501 + `requireRole` em :1514), e o case de `change-driver` ainda devolve 400 `{ error: 'Invalid reason', validReasons: [...] }` (index.ts:2234-2238). Todos esses chegam ao operador como 'Edge Function returned a non-2xx status code', enquanto o `cancelMutation` do mesmo arquivo já resolve com `mensagemDeErro` e documenta exatamente esse motivo no comentário. Mantida em médio: atinge troca de motorista, bônus de prioridade (dinheiro) e edição de paradas, mas o efeito é só de diagnóstico — nenhuma ação é executada ou perdida por causa disso.

**geo-gateway: isochrone/tilequery/optimization com .passthrough() injetam path cru na URL da Mapbox (com o token de servidor)**  
`supabase/functions/_shared/schemas.ts:309` · _Schema permissivo_

Os tres ramos sao mesmo `.passthrough()` e o handler repassa o body cru (`case "isochrone": case "optimization": case "tilequery": return await provider.raw(action, body)`, geo-gateway/index.ts:149-151); `profile`/`tileset` entram como segmento de caminho sem enum nem regex e `call()` anexa o token no fim. O unico gate de papel da edge e o de `provider-status` (index.ts:234, requireRole admin/manager) - o resto so exige JWT (config.toml:79-80 verify_jwt=true). Rebaixei de critico: o host esta fixo em `const BASE = "https://api.mapbox.com"` (mapbox.ts:14), entao o path injetado nao manda o token para fora da Mapbox (nao ha vazamento de credencial, so escolha de endpoint/SKU pago), e o `geo_budget` com `blocked` ja corta o provedor em 429 (resolver.ts:96,107). Impacto real = abuso de custo por qualquer usuario autenticado, nao acesso a pedido/motorista. A falta de faixa em lat/lng tambem procede (geoPoint tem min/max em schemas.ts:175-176; os ramos passthrough nao).

**lalamove-uapi: o contrato nao tem o ramo `price-calculate` (nem outras 9 acoes implementadas) - a cotacao comparativa sempre falha**  
`supabase/functions/_shared/schemas.ts:661` · _Schema permissivo_

Confirmado: o `discriminatedUnion("action")` tem 15 literais (set-token, status, refresh-token, list-orders, wallet-balance, wallet-transactions, fleet-favorites, fleet-blocked, favorite-driver, block-driver, rate-driver, download-receipt, coupons, exchange-coupon, bulk-import) e nenhum e `price-calculate`; o handler valida o input mesclado e retorna antes do switch (index.ts:810-815), logo `case 'price-calculate'` (:1073), `'search-orders'` (:986), `'order-detail'` (:972), `'user-info'` (:1060) e `'city-info'` (:1068) sao inalcancaveis. O caminho vivo e `comparar-cotacao` -> `cotarNaUapi` -> 422. Rebaixei de alto: a cotacao v3 continua sendo criada e o erro aparece no retorno (`{ret: 422, msg: 'lalamove-uapi respondeu 422'}` -> `compararCotacoes(...)`, lalamove-api/index.ts:1586-1589), ou seja a comparacao esta morta mas nao ha pedido nem cobranca errados.

**lalamove-api: `metadata.supplierContact` e telefone sem E.164 nem teto, ao lado de `pickupContactPhone` que exige E.164**  
`supabase/functions/_shared/schemas.ts:868` · _Schema permissivo_

Confirmado em todo o trajeto: o contrato aceita qualquer string, o valor vai para `supplier_contact` na criacao do pedido (lalamove-api/index.ts:1704) e depois e usado como destino de WhatsApp (`[{ role: 'supplier', channel: 'whatsapp', to: orderData.supplier_contact }]`, lalamove-webhook/index.ts:751), onde um numero inutilizavel so gera log (`Ad-hoc recipient with unusable phone dropped`, send-notification/index.ts:922-928). A incoerencia com `pickupContactPhone` tres linhas abaixo e real. Mantenho medio em vez de alto porque `normalizePhone` aceita os formatos soltos do cadastro ((41) 99999-8888, +55 41 ...) - so entrada realmente sem telefone falha - e o efeito e um aviso de coleta perdido, nao pedido nem cobranca errados.

**v1 é a DEFAULT_VERSION com sunset em 2026-12-31 e nenhum código compara a data**  
`supabase/functions/_shared/contract.ts:47` · _Versionamento v1/v2_

Os três fatos conferem: DEFAULT_VERSION="v1" (:20), DEPRECATED_VERSIONS=["v1"] (:41), sunset "2026-12-31" (:47). Varri todo o repo por usos de DEPRECATION_SCHEDULE/sunsetDate: só describe.ts:186 (expõe no corpo), contract.ts:100/263-265 (monta Warning/Sunset) e testes — nenhuma comparação com a data corrente, nenhum guard de CI. A partir de 01/01/2027 toda resposta sem header sai com Sunset no passado e Warning afirmando remoção numa data já vencida. Baixei de alto para medio: nada quebra entrega, cobrança ou acesso — RFC 8594 não obriga o cliente a tratar Sunset vencido como recurso removido, e o efeito prático é aviso falso/ruído permanente para integrador externo. A ação (empurrar a data ou trocar o default) continua necessária antes de 31/12.

**CORS bloqueia x-contract-version e não expõe Sunset/Warning: cliente de navegador não consegue sair do v1**  
`supabase/functions/_shared/cors.ts:38` · _Versionamento v1/v2_

Confirmado nos dois pontos: a lista de Allow-Headers (:38 em corsFor e :53 em corsHeaders) não tem x-contract-version, e `grep -rn Expose-Headers supabase/ src/` não retorna nada. `grep -rn x-contract-version src/` também não retorna nada — o front nunca manda o header, então hoje nada quebra; é bloqueio de migração, não falha em produção. Corrijo uma parte do achado: o readiness NÃO depende de Expose-Headers — useContractV1SunsetReadiness.ts:57 lê a RPC get_contract_v1_sunset_readiness (telemetria gravada no servidor), não headers de resposta. O que de fato trava o indicador é o front não enviar versão alguma, e para enviar pelo navegador o preflight precisaria aceitar o header. Alto → medio por não haver impacto corrente.

**Versão inválida é servida como v1 em silêncio; UNSUPPORTED_VERSION é código morto**  
`supabase/functions/_shared/contract.ts:78` · _Versionamento v1/v2_

Confirmado: :78 cai no default para qualquer valor que :85 não reconheça, e o teste contract.test.ts ("resolveContractVersion: default quando ausente/ inválido") trava isso com `?v=v99` → DEFAULT_VERSION. O grep de UNSUPPORTED_VERSION bate só em contract.ts:35 (comentário), :165 (definição), gerar-openapi.ts:156 e dois docs — nunca é produzido. Mantenho medio, não alto: v2 é superset retrocompatível de v1, então o payload do integrador continua validando e a resposta continua correta; o dano é o integrador acreditar que migrou (e, junto com o achado dos campos ignorados, mandar campo novo que ninguém lê).

**v2 anuncia campos que nenhuma edge lê: windowDays (evaluate-driver) e buildId (web-vitals)**  
`supabase/functions/_shared/schemas.ts:47` · _Versionamento v1/v2_

Confirmado nos dois. `grep -rn windowDays --include=*.ts` bate só em schemas.ts:47, na cópia gerada src/contracts/schemas.generated.ts:52 e no campo homônimo do hook de readiness; evaluate-driver/index.ts não tem nenhuma ocorrência de window/days/janela/interval — a edge só valida contra o schema (:264-265) e calcula com janela fixa. buildId idem: schemas.ts:1030/1050 e a cópia gerada, nada em web-vitals/index.ts (a ocorrência em vite.config.ts:30 é outra coisa). Mantenho medio: evaluate-driver mexe em avaliação de motorista — quem migrar para v2 e mandar windowDays: 7 recebe a avaliação da janela errada sem erro nem aviso.


### BAIXO

**Guard de contratos aceita import sem uso: presença de `from "../_shared/contract.ts"` conta como contrato aplicado** — **corrigido na PR #1761**  
`scripts/ci/check-edge-contracts.mjs:114` · _Contrato aplicado_

A régua é literalmente só import + nome no registro; nenhuma checagem de getSchema/validateContract. É o buraco por onde sms-callback passa (grep por getSchema|validateContract|parseJsonBody|contractSchemaResponse em supabase/functions/sms-callback/ não retorna nada e o guard sai 0). Confirmei também que contract.test.ts parte de Object.keys(CONTRACT_REGISTRY) e valida schema em memória, sem exercitar handler. Rebaixei de medio para baixo: é lacuna de CI, sem impacto direto em entrega, cobrança, dado de motorista ou acesso — o impacto é o do achado do sms-callback, que já contabilizei lá.

**sms-callback: contrato registrado e nunca aplicado no runtime — único dos 29 do registro** — **corrigido na PR #1761**  
`supabase/functions/sms-callback/index.ts:32` · _Contrato aplicado_

Confirmado o fato: a entrada existe ('sms-callback': { v1: smsCallbackV1, v2: smsCallbackV2 } em schemas.ts:1167), o index.ts importa só DEFAULT_VERSION e jsonResponse, e grep por getSchema/validateContract/parseJsonBody na pasta inteira não retorna nada; o corpo entra por JSON.parse(await req.text()) e erro de parse devolve 400 json_invalido, enquanto a OpenAPI publicada promete 422 ContractValidationError. Rebaixei de alto para baixo: smsCallbackV1 é z.object({type?,id?,data?}).passthrough() com TODOS os campos opcionais e sms-callback está em OPTIONAL_BODY_CONTRACTS, então aplicar o contrato só recusaria corpo não-objeto e trocaria 400 por 422 — nada de entrega, cobrança ou dado de motorista muda. Além disso o fluxo já tem validação adiante: channel.parseDeliveryReport/parseInbound devolvem null para o que não reconhecem e o webhook responde 2xx sem gravar, e a edge é fail-closed no segredo de header. Defeito real, mas é divergência de contrato publicado, não furo de validação.

**eventos-inbox: a dispensa cita um contrato que vem desligado por padrão (PROMO_EVENTOS_CONTRATO=off)**  
`supabase/functions/eventos-inbox/index.ts:26` · _Contrato aplicado_

Fato confirmado: lerModoContrato devolve 'off' para qualquer valor fora de 'avisar'/'exigir'; com 'off' o bloco de validarContrato inteiro é pulado e sobra lerEnvelope; a variável não é definida em lugar nenhum do repo (grep só acha os 3 comentários e a leitura do env — e inventario/estado/edges.json a lista como segredo lido, sem valor). O texto da dispensa no guard cita 'modo PROMO_EVENTOS_CONTRATO=exigir' como se fosse o estado vigente. Rebaixei de medio para baixo: a autenticação é HMAC sobre bytes crus (lerPostAssinado recusa antes de qualquer leitura) e o envelope ainda é conferido por lerEnvelope, então o que falta é conferência do campo `dados` de emissores já autenticados — e o estado do secret em produção segue NÃO VERIFICADO (não há MCP do projeto iecgydonctmabiijadsf nesta sessão). É inexatidão de justificativa documental com efeito prático pequeno.

**Versão de contrato não suportada cai em silêncio no v1: UNSUPPORTED_VERSION existe e nunca é emitido**  
`supabase/functions/_shared/contract.ts:77` · _Contrato aplicado_

Confirmado nos três pontos: resolveContractVersion devolve DEFAULT_VERSION quando normalizeVersion retorna null; normalizeVersion só aceita o que está em SUPPORTED_VERSIONS; e grep por UNSUPPORTED_VERSION em supabase/ e src/ só acha o comentário do ciclo de vida e a declaração em ERROR_CODES — nenhum emissor. O comentário do próprio arquivo promete que a versão removida 'passa a ser resolvida como UNSUPPORTED_VERSION', o que o código não faz. Severidade baixa e não media: hoje o efeito é fail-closed e não fail-open — quem erra o header é validado contra v1, que é a versão mais restrita (v2 é superset retrocompatível), então no pior caso recebe 422, não aceitação indevida. A parte do sunset de 2026-12-31 é risco futuro condicionado a uma mudança de código, não defeito observável agora.

**telemetry-csp-report: dispensa também escapa do detector porque o parse mora em módulo irmão**  
`supabase/functions/telemetry-csp-report/report.ts:66` · _Contrato aplicado_

Reproduzido: leCorpoComoJson sobre telemetry-csp-report/index.ts devolve false, porque o guard lê só <nome>/index.ts e o index faz apenas await req.text(); o JSON.parse está em report.ts, dentro de summarize(). Impacto de negócio nulo, como o próprio achado reconhece — o relatório CSP só vira console.warn, o corpo é limitado por MAX_BODY_BYTES e há rate limit por IP (acceptReports) antes da leitura, e normalize/push descartam o que não é objeto. Vale como confirmação do mecanismo quebrado (mesma causa do item do zapp-callback), não como defeito nesta edge.

**docs/API_CONTRACTS.md afirma 33 edges no CONTRACT_REGISTRY; são 29**  
`docs/API_CONTRACTS.md:45` · _Contrato aplicado_

Contei as chaves do CONTRACT_REGISTRY com o mesmo regex do guard: 29. O guard imprime '35 edges, 29 contratos no registro' e o YAML diz '26 de 29'. O número '30 edges' do mesmo parágrafo também está errado de outro jeito: 29 index.ts chamam contractSchemaResponse, mas 3 deles (dp-sync, mfa-session-log, singu-sync) estão FORA do registro e respondem 404 UNKNOWN_CONTRACT — dentro do registro são 26, exatamente o que o YAML diz. Documento que o integrador usa para saber o que está coberto; severidade baixa confirmada.

**422 sem `fields` e com mensagem crua do Postgres em mcp-query** — **corrigido na PR #1761**  
`supabase/functions/mcp-query/index.ts:233` · _Formato de erro_

Literal: falha de execução da RPC vira `json({ error: error.message, operation }, 422)` — `error` string, sem code/fields, status reservado a validação de payload (contract.ts:219-221 'Falhas de validação usam SEMPRE status 422'). O contraste com external-db-bridge:335-343 (INTERNAL_ERROR, mensagem só no log) também é real. Severidade rebaixada de alto para baixo: quem chega nesse ponto já passou por can_run_db_diagnostics e tem permissão de introspecção do banco, então a mensagem do Postgres não revela nada que o chamador não possa consultar; o efeito prático é só classificação errada de status (monitoramento conta como erro de cliente).

**lalamove-gateway nunca emite `x-contract-version`, apesar do comentário afirmar que sim**  
`supabase/functions/lalamove-gateway/index.ts:179` · _Formato de erro_

Confirmado por grep: as 10 chamadas de `json(` (201, 213, 258, 261, 265, 320, 345, 378, 386, 391) param no 3º argumento (requestId); nenhuma passa `version`, e jsonResponse só escreve o header quando recebe versão (contract.ts:253-255). O comentário da linha 179 ('Etapa 35: o 200 também leva x-contract-version') contradiz o código — isso é defeito factual, não estilo. Severidade rebaixada de médio para baixo: nenhum consumidor do front lê `x-contract-version` (grep em src/lib não achou nenhum), a edge continua resolvendo e contabilizando a versão (trackContractUsage, linha 216) e o 422 sai certo via errorResponse; o custo é só observabilidade/negociação de versão. A segunda parte (400 na linha 258 para action desconhecida) é escolha de status, sem defeito observável.

**web-vitals: código de erro fora de ERROR_CODES e 429/413 sem corpo algum** — **corrigido na PR #1761**  
`supabase/functions/web-vitals/index.ts:47` · _Formato de erro_

Literal e verificado: o 405 usa `code: "method_not_allowed"`, que não está em ERROR_CODES (contract.ts:162-179), sem fields nem meta; e 429/413 saem como `new Response(null, ...)` nas linhas 55, 59 e 63, embora ERROR_CODES.RATE_LIMITED exista. A observação sobre `jsonResponse(body: unknown)` (contract.ts:245) explicando a passagem no typecheck também confere. Severidade rebaixada de médio para baixo: o chamador é o beacon de Web Vitals do próprio front (telemetria fire-and-forget); nenhum fluxo de negócio — pedido, cobrança, motorista ou acesso — lê essas respostas, e o corpo de um 429/413 de beacon é descartado pelo navegador.

**requireCronCaller responde 401 carregando `code: "FORBIDDEN"` e mensagem de 403** — **corrigido na PR #1761**  
`supabase/functions/_shared/dispatcher.ts:46` · _Formato de erro_

Confirmado literalmente na linha 46 (status 401, texto 'Forbidden: cron dispatcher key required', code 'FORBIDDEN' no topo do body, `new Response` cru sem x-contract-version) e as 4 edges de cron citadas conferem por grep (escalate-alerts, job-worker, lalamove-token-refresh, check-driver-alerts). A incoerência status × código é real. Severidade rebaixada de médio para baixo: o chamador é sempre máquina (agendador com DISPATCHER_KEY ou service_role); nenhum operador lê essa resposta e nenhuma tela depende dela — o prejuízo é diagnóstico de cron, não entrega/cobrança/acesso de usuário.

**LiveMapPage renderiza o mesmo banner de erro duas vezes**  
`src/pages/LiveMapPage.tsx:260` · _Front (bug/a11y/perf)_

Confirmado: `{fetchError && (` aparece em :178 e em :260, ambos com `<span>{fetchError}</span>` e botão 'Tentar agora', sem condição que exclua um do outro. Rebaixado para baixo: defeito só visual (duas faixas vermelhas idênticas empurrando o mapa), sem efeito em pedido, cobrança ou dado de motorista.

**Trocar o filtro de veículo/status derruba e recria o canal Realtime do mapa e refaz a consulta completa**  
`src/components/map/hooks/useTrackingData.ts:161` · _Front (bug/a11y/perf)_

Confirmado: o efeito que chama `assinarActiveDeliveries(aplicarLista, aoEvento)` (:150) fecha em `}, [vehicleFilter, statusFilter]);` (:161), e `filtrar()` (:60-70) é puramente local sobre a lista já carregada. O cleanup roda antes do próximo efeito, e com um único assinante `inscritos.size === 0` → `supabase.removeChannel(canal)` + `desligarRedeDeSeguranca()` (activeDeliveries.ts:221-229), seguido de nova inscrição que refaz `carregarActiveDeliveries()`. Rebaixado para baixo: custo de rede/banco e piscada no mapa; o hook é usado em 3 telas (GoogleMapsCanvas:102, Google3DCanvas:39, useLiveMapView:46), então nem sempre o contador chega a zero — sem impacto em pedido, cobrança ou acesso.

**`setTimeout` de 1,5 s após criar o pedido não tem cleanup — dispara reset e `onSuccess` fora de hora**  
`src/components/orders/newOrder/useOrderSubmission.ts:374` · _Front (bug/a11y/perf)_

Confirmado: `setTimeout(() => { resetAll(); onOpenChange(false); onSuccess(); }, 1500);` sem ref nem `clearTimeout` em todo o arquivo. O efeito observável existe e é estreito: o dialog só desmonta junto com a OrdersPage (`{novoJaAberto && (<Suspense><NewOrderDialog .../>)}`, OrdersPage.tsx:507-510) e, no passo 'done', `busy` é falso, então o Voltar do navegador não está travado — nessa janela de 1,5 s `onOpenChange` = `fecharNovoPedido` → `setNovoParam('')` → `setSearchParams` do react-router disparado de componente desmontado, puxando a navegação de volta para /orders. Severidade baixa: janela de 1,5 s, sem perda de dado (o pedido já foi criado) e `onSuccess` = `handleRefresh` (invalidate) é inócuo.

**A memoização de `OrderRow` é anulada em toda linha com alerta Guardian**  
`src/components/dashboard/ordersTable/OrdersTableDesktop.tsx:255` · _Front (bug/a11y/perf)_

Confirmado, inclusive o contraste: `OrderRow = memo(function OrderRow(...))` (:37) com comparação rasa; as demais props são estáveis (`onToggleSelect`/`onToggleAll` vêm de `useCallback` em OrdersTable.tsx:21/33, `openAlerts` de `useMemo` em :204), então o único quebra-memo é `guardianAlert={getGuardianAlert(order, openAlerts)}` chamado dentro do `.map` (:247-255), e `getGuardianAlert` devolve objeto literal novo quando há alerta (config.ts:69/72/76) e `null` estável quando não há (:78). Severidade baixa: só custo de render nas linhas com alerta, sem efeito em dado ou operação.

**Reenviar um aviso geográfico desabilita e põe spinner em TODOS os botões da lista**  
`src/components/orders/OrderGeoEvents.tsx:189` · _Front (bug/a11y/perf)_

Confirmado: dentro de `events.map((event) => ...)` (:152) o botão usa `disabled={resend.isPending}` e `{resend.isPending ? <Loader2 .../>}` da mutation compartilhada, sem discriminar a linha em andamento. Baixo: confunde o operador, mas o `disabled` global impede envio duplicado, então não há risco de aviso repetido ao motorista/cliente.

**Matriz de distâncias renderizada como tabela de dados sem `scope` em nenhum cabeçalho**  
`src/pages/map-tools/RouteTab.tsx:190` · _Front (bug/a11y/perf)_

Confirmado quantitativamente: `grep -c '<th' RouteTab.tsx` = 4 e `grep -c 'scope=' RouteTab.tsx` = 0, contra `scope="col"` presente nos `<th>` de OrdersTableDesktop.tsx (:241, :247...). A tabela é bidimensional (cabeçalho de coluna por ponto + `<th>` por linha), então leitor de tela anuncia cada distância sem o par origem/destino. Único reparo no achado: o rótulo real é 'Distâncias entre os pontos' (:186), não 'Matriz entre os pontos'. Baixo: ferramenta interna de rota, sem impacto em entrega ou cobrança.

**`evaluate-driver`: erro 422 chega ao operador como "Edge Function returned a non-2xx status code"**  
`src/hooks/useEvaluateDriver.ts:59` · _Front × edge_

O código é como descrito (`throw new Error(error.message || ...)` em useEvaluateDriver.ts:58-60, useDriverEvaluations.ts:112 e log-only em useIncidents.ts:314-318) e `mensagemDeErro` existe para isso. Porém o gatilho alegado (422 de contrato) é improvável pelo caminho do front: `orderId` vem de `order?.id`, que é o UUID local (useDriverEvaluation.ts:41 `const orderId = order?.id ?? null;`), `triggeredBy` é literal fixo e `rating` não é enviado nessas chamadas — nenhum campo digitado chega ao schema. O que de fato escapa como texto genérico são os não-2xx reais da edge: 403 do `requireRole(req, ["admin","manager","operator"])` (evaluate-driver/index.ts:230) e os 500 de `{ error: 'Erro ao buscar motorista' }` (:303) / `{ error: 'Internal server error' }` (:649). Defeito de diagnosticabilidade, sem impacto em entrega, cobrança ou acesso; severidade rebaixada de médio para baixo.

**Chat de IA sem limite de 1000 caracteres e cego para 422 do `route-analyzer`**  
`src/components/dashboard/AIRouteChatbot.tsx:239` · _Front × edge_

Confirmado: o `Input` do chat realmente não tem `maxLength` e o contrato limita `message` a 1000 (`message: z.string().max(1000).optional()`). Mais forte do que o achado diz: como `FunctionsHttpError.message` é sempre 'Edge Function returned a non-2xx status code', os ramos `errorMsg.includes('429')` e `'402'` são código morto — nem o limite de requisições nem o fim dos créditos de IA chegam ao operador. Mesmo padrão em OrderAiAnalysisBox.tsx:47-52. Correção factual: a mensagem do usuário NÃO some do fluxo — ela é adicionada em `setMessages(prev => [...prev, userMessage])` e ainda recebe uma resposta de erro do assistente. Impacto apenas no recurso de IA auxiliar; severidade baixa.

**Teste de notificação mostra erro genérico quando a edge reprova `webhookUrl`/`alertType`**  
`src/hooks/useTestNotification.ts:32` · _Front × edge_

O relance cru existe nos dois hooks e o contrato exige `webhookUrl` em formato URL. Mas a premissa 'digitados pelo operador na hora' é imprecisa: no único chamador (AlertConfigCard.tsx:327-341) tanto `webhookUrl` quanto `alertType` vêm da linha salva de `alert_configurations` (`config.n8n_webhook_url`, `config.alert_type`), então o 422 só ocorre se já houver URL malformada gravada. O defeito real que sobra é o mesmo dos outros itens: qualquer não-2xx (incluindo 422 com `fields`) vira o texto genérico do supabase-js no toast. Impacto restrito ao botão de teste do painel de alertas; severidade rebaixada de médio para baixo.

**geo-gateway `static`: `style`, `markers[].color` e `markers[].label` sem formato entram crus no path da Static Images API**  
`supabase/functions/_shared/schemas.ts:298` · _Schema permissivo_

As tres declaracoes sao mesmo so de tamanho e `style` entra como segmento de caminho junto com o token. Mas e a mesma classe (e as mesmas mitigacoes) do achado 1: host fixo em api.mapbox.com, sem vazamento de token, corte por orcamento. Especifico deste caso: `color` tem teto de 7 caracteres e so o primeiro `#` e removido, entao o pior resultado e overlay invalido -> erro 502/414 da Mapbox, nao escrita nem acesso indevido; e a URL acima de 8 KB ja e barrada. Rebaixado de alto para baixo: endurecimento valido, impacto de negocio marginal e ja contado no achado 1.

**zapp-callback grava telefone completo em log**  
`supabase/functions/zapp-callback/index.ts:166` · _Segurança_

Confirmado literalmente: o telefone inteiro sai no log da edge, sem truncamento, e a convencao oposta existe no repo (lalamove-webhook/index.ts:661 corta em 6 digitos). Impacto real limitado: e um dado de contato por evento de opt-out, visivel so a quem ja tem acesso ao painel do projeto ou ao dreno de logs — nao afeta entrega, cobranca nem acesso. Vale a correcao (mascara/sufixo), mas como higiene de PII, nao como medio.

**send-notification loga o e-mail completo do destinatario**  
`supabase/functions/send-notification/index.ts:1782` · _Segurança_

Confirmado literalmente na linha 1782, dentro do caminho de sucesso do envio pelo Resend. Em edge de notificacao em massa isso deposita a lista de destinatarios no log de producao sem ganho de diagnostico (o Resend devolve id da mensagem). Impacto limitado a PII em log acessivel a quem ja tem o painel/dreno — nao muda entrega nem cobranca.

**new-device-alert le corpo e busca RESEND_API_KEY no cofre antes de autenticar**  
`supabase/functions/new-device-alert/index.ts:48` · _Segurança_

Confirmada a ordem exata: parseJsonBody (:48), validateContract (:54), client service_role (:63), RPC `edge_secret` buscando RESEND_API_KEY (:71-81) e o 503 de chave ausente (:84-95) acontecem TODOS antes do `supabaseAuth.auth.getUser()` (:104). config.toml:172-173 confirma `[functions.new-device-alert] verify_jwt = false`, entao anonimo aciona a RPC do cofre e distingue pelo 503 se a chave do Resend esta configurada. Impacto real pequeno: nao envia e-mail nem revela valor de segredo (o 503 e so um booleano de configuracao) e nao da acesso a dado de pedido/motorista — mas e caminho pre-autenticacao desnecessario, barato de reordenar.

**sms-callback está no CONTRACT_REGISTRY mas ignora o header de versão e nunca usa o schema** — **corrigido na PR #1761**  
`supabase/functions/sms-callback/index.ts:46` · _Versionamento v1/v2_

Factualmente correto: :32 importa só DEFAULT_VERSION e jsonResponse, :46 fixa DEFAULT_VERSION em toda resposta, :93 faz JSON.parse cru com 400 "json_invalido" (:95), e não há nenhuma ocorrência de resolveContractVersion/getSchema no arquivo — mas "sms-callback" está em CONTRACT_REGISTRY (schemas.ts, chave `"sms-callback": { v1: smsCallbackV1, v2: smsCallbackV2 }`), e o guard check-edge-contracts.mjs:114-121 só cobra o import e a chave. Baixei de medio para baixo: o corpo não fica sem validação — channel.parseDeliveryReport/parseInbound interpretam e descartam o que não reconhecem (:98-103, caminho `write.ignore`) — e quem chama é webhook de provedor de SMS, que nunca manda x-contract-version. Resta inconsistência de camada, sem defeito observável no fluxo de negócio.

**Telemetria de versão ausente em 4 contratos, incluindo os dois de maior volume (login-guard e web-vitals)**  
`supabase/functions/web-vitals/index.ts:41` · _Versionamento v1/v2_

A contagem bate exatamente: percorri as 29 chaves de CONTRACT_REGISTRY e as 4 sem trackContractUsage são passkey-register, login-guard, web-vitals e sms-callback (25/29). web-vitals/index.ts:41 resolve a versão e responde com os headers, sem registrar uso. Baixei de medio para baixo por um erro de raciocínio do achado: como hoje 100% do tráfego resolve v1, incluir ou excluir essas edges não move o v1Ratio (numerador e denominador perdem as mesmas chamadas). O que se perde de verdade é volume e a lista contracts_using_v1 — visibilidade para a decisão, não um número errado.

**O passo 3 do ciclo de vida documentado não funciona: tirar v1 de SUPPORTED_VERSIONS não gera UNSUPPORTED_VERSION**  
`supabase/functions/_shared/contract.ts:34` · _Versionamento v1/v2_

O descompasso entre comentário e código é real (:34-35 vs :78), e se repete em docs/API_CONTRACTS.md:97. Mesmo seguindo o plano documentado (PLANO_FRONTEND_190_ETAPAS.md:280: trocar DEFAULT_VERSION para v2 E tirar v1 de SUPPORTED_VERSIONS), quem pedir v1 explicitamente não recebe UNSUPPORTED_VERSION — normalizeVersion devolve null e cai no default. Severidade baixo, não medio: é a mesma causa-raiz do achado da versão inválida (falta de erro para versão não suportada) e se resolve com o mesmo patch; isolado, é divergência de documentação sem efeito hoje.

**Quatro caminhos de resposta chamam jsonResponse sem a versão, saindo sem x-contract-version/Sunset/Warning**  
`supabase/functions/send-manual-message/index.ts:98` · _Versionamento v1/v2_

Contei os argumentos de todas as 150 chamadas de jsonResponse em supabase/functions/ com um parser de parênteses: exatamente 4 em produção passam 3 argumentos — send-manual-message:98, lalamove-uapi:145, describe.ts:243 e :245 (a quinta é um arquivo de teste, lalamove-api/cancel-apos-coleta-549.test.ts:26). Confere também que send-manual-message tem o helper body(...) que já resolve a versão e é usado no caminho feliz (:95). Impacto baixo e corretamente classificado: são headers informativos em caminhos de erro/descoberta, sem efeito em dado de pedido.

**Header x-contract-version vazio anula o fallback para ?v= e devolve v1**  
`supabase/functions/_shared/contract.ts:72` · _Versionamento v1/v2_

Reproduzido, não só lido: com `new Request("https://x.dev/fn?v=v2", { headers: { "x-contract-version": "" } })`, headers.get devolve "" (não null), o `??` para ali e raw fica "" — normalizeVersion("") devolve null (:83) e a requisição é servida como v1 apesar do ?v=v2. Severidade baixo está certa: depende de proxy/SDK que mande o header sempre vazio, e o resultado é continuar no v1 (compatível), não um erro.


## Refutados na verificação

Levantados pelos varredores e derrubados ao reler o código — ficam aqui para não voltarem como achado novo:

- **get-mapbox-token decide pular a autorização lendo `healthCheck` do corpo cru, não de contract.data** (`supabase/functions/get-mapbox-token/index.ts`) — A linha é exatamente a citada, mas não há defeito observável — o próprio achado admite isso. getMapboxTokenV1 é cronWorkerBody.extend({ healthCheck: z.boolean().optional() }) com .passthrough(), sem coerce, default ou transform, e a leitura acontece DEPOIS do validateContract, que já garantiu que o
- **lalamove-uapi despacha pelo `action` cru da query, não pelo validado em contract.data** (`supabase/functions/lalamove-uapi/index.ts`) — Li o trecho: o despacho usa mesmo a variável montada na linha 810, mas não há divergência possível. lalamoveUapiV1 é z.discriminatedUnion('action', [...]) com z.literal em cada ramo, e o valor validado é o MESMO que foi mesclado no input ({ ...rawBody, ...(action ? { action } : {}) }) — se action nã
- **401/403 de 13 edges saem fora do formato único (helper compartilhado)** (`supabase/functions/_shared/auth.ts`) — O texto do achado é literalmente correto (os dois helpers montam `new Response` com `error` string, sem `error.code`/`fields`/`meta` e sem `x-contract-version`; 13 index.ts usam requireRole, conferido por grep). Mas não há defeito observável: o front trata esse formato legado DE PROPÓSITO em src/lib
- **Validações de campo da lalamove-api devolvem 400 com corpo legado em vez de 422 + fields** (`supabase/functions/lalamove-api/index.ts`) — Metade da evidência é código morto: o contrato roda ANTES do switch, sobre o input mesclado query+corpo (index.ts:1456-1474), e o schema já exige os campos que o achado cita — `get-driver` tem orderId e driverId com min(1) (schemas.ts:941-945), `change-driver` tem orderId, driverId e reason como z.e
- **lalamove-uapi: 10 validações em 400 legado obrigam o front a casar a mensagem por regex** (`supabase/functions/lalamove-uapi/index.ts`) — Refutado nos dois pontos. (1) Das 10 linhas citadas, as 9 de validação são inalcançáveis: validateContract roda antes do switch (index.ts:802-815) e o schema já exige cada campo — order_uuid via `uapiId` em download-receipt/rate-driver (schemas.ts:650-726), driver_fid e driver_action em favorite/blo
- **401/403 de requireRole saem fora da camada de contrato: sem x-contract-version, sem Warning/Sunset e fora do formato único** (`supabase/functions/_shared/auth.ts`) — As linhas citadas existem exatamente como descrito, mas o mesmo fluxo já tem tratamento deliberado do outro lado: src/lib/edge-error.ts:38-55 reconhece explicitamente o formato `{ error: 'texto' }` ("Formato legado das edges mais antigas") e ainda lê `code` do topo do corpo — é assim que o MFA_REQUI
- **lalamove-webhook: `data: z.unknown()` enquanto o handler le ~20 subcampos de `data`, inclusive preco e coordenada** (`supabase/functions/_shared/schemas.ts`) — A linha existe como descrito, mas os defeitos afirmados ja tem tratamento no mesmo fluxo: (a) a origem nao e arbitraria - o corpo so chega ao switch apos a validacao HMAC (`if (!hmacResult.valid) ... return jsonResponse({ error: 'Invalid signature' }, 401)`, index.ts:308-324); (b) a faixa geografica
- **send-notification: array `recipients` sem limite de tamanho - um payload grande vira N mensagens pagas** (`supabase/functions/_shared/schemas.ts`) — O `.max()` realmente nao existe, mas o fluxo ja barra o abuso descrito: as DUAS listas so sao lidas para chamador de servico - `const requestRecipients = isServiceRoleCaller(req) ? ... : []` (index.ts:771) e `const metadataRecipients = isServiceRoleCaller(req) ? normalizeRecipients(metadata?.recipie
- **send-notification: `metadata: z.record(z.unknown())` com ~10 campos conhecidos lidos por nome, inclusive o bypass de horario silencioso** (`supabase/functions/_shared/schemas.ts`) — Cada leitura citada tem guarda de tipo no proprio ponto de leitura: `metadata?.always_send !== true` so libera booleano verdadeiro (comportamento desejado - quem grava e o `geo_emit_event`), `geo_event_id` tem `if (typeof geoEventId !== "string") return;` (:1365-1366) e as variaveis de template so e
- **send-notification: `alert_id`/`order_id`/`driver_id` como string livre onde a coluna e uuid - o registro de entrega e perdido em silencio** (`supabase/functions/_shared/schemas.ts`) — A perda silenciosa do ledger existe, mas nao e causada pela permissividade do contrato e a correcao proposta nao mudaria nada: todos os chamadores ja mandam uuid (`alert_id: event.id` de order_geo_events em src/components/orders/OrderGeoEvents.tsx:89, `alert_id: newAlert.id` em check-driver-alerts/i
- **external-db-bridge: `table` como string livre e `filters`/`body` como `z.record(z.unknown())` em update/delete** (`supabase/functions/_shared/schemas.ts`) — A allowlist e aplicada antes de qualquer acesso ao banco externo e a edge inteira exige admin com MFA (`const authCheck = await requireRole(req, ["admin"], corsFor(req), { requireMfa: true });`, index.ts:247) - ou seja, tabela livre no contrato vira 403 do handler, nao acesso indevido. A duplicacao
- **evaluate-driver: contadores sem teto, sem `.int()` e sem coerencia entre si alimentam o score de risco e o bloqueio automatico** (`supabase/functions/_shared/schemas.ts`) — Refutado no ponto central: os numeros do corpo so sao usados quando o chamador apresenta a service_role exata (`const chamadorConfiavel = serviceKey.length > 0 && bearer === serviceKey;`, index.ts:228; `const payloadEstatistico = chamadorConfiavel && ...`, :445) - o comentario C-003 em :440-443 docu
- **Nenhuma chamada do front envia `x-contract-version`: 100% do tráfego roda no contrato v1, deprecado com sunset em 2026-12-31** (`src/integrations/supabase/client.ts`) — Os fatos conferem (client.ts não define `global.headers`; `grep -rn x-contract-version src/` só acha queryKeys e o painel; DEFAULT_VERSION='v1' e v1 em DEPRECATED_VERSIONS com sunset 2026-12-31), mas nenhum dos dois efeitos alegados é defeito observável: (a) v1 continua aceita e processada normalmen
- **Importação de CSV engole o motivo do 422 e não diz quais IDs falharam** (`src/components/orders/ImportCSVDialog.tsx`) — Refutado no ponto central: o 422 citado é inalcançável e a correção proposta já existe. `extractOrderIds` (src/components/orders/csvImport.ts:52-54) já filtra `.filter(id => id.length > 5)` antes de popular `orderIds`, então nenhum `orderId` vazio ou curto chega ao corpo — o `z.array(z.string().min(
- **Reenvio de aviso geográfico perde o motivo do 422 de `send-notification`** (`src/components/orders/OrderGeoEvents.tsx`) — O `if (error) throw error` existe, mas o 422 alegado é inalcançável: todos os campos exigidos pelo contrato são derivados do servidor e não-vazios — `alert_id: event.id` (uuid da linha), `type: event.event_type` (coluna da linha), `severity: 'INFO'` literal do enum, `title` com fallback `?? event.ev
- **Destaque de campo no formulário de pedido é deduzido por texto da mensagem, não pelo `fields` do contrato** (`src/lib/orderErrors.ts`) — Os fatos conferem — o casamento é por frase e o teste (src/lib/orderErrors.test.ts:6,12) repete o mesmo literal, então mudar a mensagem no contrato não ficaria vermelho. Mas não há defeito observável hoje: os textos batem exatamente nas três fontes (schemas.ts:843 e :857, o espelho schemas.generated
- **`HoverPreview` (usado em toda linha da tabela de pedidos) não cancela o timer no unmount e guarda o id em estado** (`src/components/ui/hover-preview.tsx`) — REFUTADO no mecanismo principal. O item (b) — 'dois mouseenter seguidos sem mouseleave ao atravessar os filhos do trigger' — não acontece: `onMouseEnter`/`onMouseLeave` estão no mesmo `<div>` wrapper e o React emula a semântica enter/leave (não refira ao cruzar filhos), e `handleMouseLeave` limpa o
- **HMAC do webhook Lalamove assina JSON reserializado e so o bloco `data`; `eventType` e `apiKey` ficam fora da assinatura** (`supabase/functions/lalamove-webhook/security.ts`) — O fato tecnico e real, mas nao e defeito aberto: (a) a formula assinada e a oficial da Lalamove (v3_Webhook_v1.5.pdf p.8, citada em security.ts:62-64) — o emissor assina apenas `data`, entao incluir eventType/apiKey no texto assinado nao e opcao unilateral; (b) o reserializar por JSON.stringify so p
- **Gate de admin do geo-admin decide por `role` lido de JWT nao verificado** (`supabase/functions/geo-admin/index.ts`) — Sem defeito observavel no estado publicado. config.toml:85-86 traz `[functions.geo-admin] verify_jwt = true`, entao o gateway recusa qualquer token cuja assinatura nao seja do projeto antes do codigo rodar — um payload forjado com role:service_role nunca chega em getCaller. A anon/publishable key pa
- **external-db-bridge devolve ao cliente a mensagem de erro crua do Postgres externo** (`supabase/functions/external-db-bridge/index.ts`) — Refutado pelo gate do mesmo fluxo: a linha 247 exige `requireRole(req, ["admin"], corsFor(req), { requireMfa: true })` antes de qualquer execucao. O unico destinatario do 422 e um admin com MFA (AAL2) que, por contrato da edge, ja escolhe `table`, `select`, `filters` e `rpc_name` e recebe de volta a
- **simulate-driver-movement devolve a mensagem de excecao interna no 500** (`supabase/functions/simulate-driver-movement/index.ts`) — Refutado: em producao o handler nunca chega perto do banco. A linha 74-79 corta antes de qualquer acesso — `isDev` falso devolve 403 SIMULATION_DISABLED, e so depois vem o gate de admin/manager (81-101) e as escritas em active_tracking/tracking_events. A excecao tipica descrita no achado (erro de Po
- **passkey-login/register aceitam origin e rpId vindos de header do cliente quando PASSKEY_EXPECTED_ORIGIN nao esta definida** (`supabase/functions/passkey-login/index.ts`) — O fallback existe como descrito (linhas 36-48), mas nao produz falha observavel: a assercao ainda precisa ser assinada pela chave privada da credencial gravada, e o autenticador so assina rpIdHash do rpId em que a credencial foi registrada por um navegador real. Com origin/rpId escolhidos pelo ataca

## Método

Sete varredores em paralelo (contrato aplicado, formato de erro, versionamento, schemas permissivos, front × edge,
front bug/a11y/perf, segurança nas bordas), cada um com instrução de citar `arquivo:linha` lido, nunca suposto.
Cada lote de achados passou por um verificador sem acesso ao raciocínio do varredor, instruído a refutar e a
marcar `confirmado=false` na dúvida. Os 22 refutados acima são o resultado desse filtro.

Nenhuma afirmação sobre o banco de produção: **não há MCP do projeto oficial do Lalamove nesta sessão**
(`supabase/config.toml:1`), então estado de tabela, política ou volume de chamada em produção continua
NÃO VERIFICADO e nenhum achado depende disso.

