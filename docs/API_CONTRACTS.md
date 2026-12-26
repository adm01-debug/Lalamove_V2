# 📑 Contratos de API — Webhooks & Edge Functions

**Versão:** 1.0.0 · Camada de validação de schema + formato único de erro + versionamento.

## Componentes

| Arquivo | Responsabilidade |
|---|---|
| `supabase/functions/_shared/contract.ts` | Helpers puros: `validateContract`, `parseJsonBody`, `parseJsonText` (corpo já lido, para proxies que repassam bytes crus), `errorResponse`, `resolveContractVersion`, formato único de erro. |
| `supabase/functions/_shared/schemas.ts` | Registro central de schemas Zod versionados (`CONTRACT_REGISTRY`, `getSchema`). |
| `supabase/functions/_shared/contract.test.ts` | Testes de contrato (184 casos, gerados por contrato a partir das fixtures `VALID_PAYLOADS`, `WRONG_TYPE` e `EMPTY_VALUE`). |
| `supabase/functions/_shared/describe.ts` | Rota de descoberta: `GET <edge>?contract=schema` devolve o JSON Schema de cada versão (ver abaixo). |
| `scripts/contratos/gerar-openapi.ts` | Gera `docs/integracoes/openapi-edges.yaml` a partir do `CONTRACT_REGISTRY`; `--check` é rodado no CI pelo `contract.test.ts`. |
| `docs/integracoes/openapi-edges.yaml` | OpenAPI 3.1 das Edge Functions com contrato (gerado — não edite à mão). |

## Descoberta do schema (`?contract=schema`)

Toda edge que usa a camada de contrato responde à descoberta **antes** do handler:

```bash
curl "https://<projeto>.supabase.co/functions/v1/send-notification?contract=schema"
```

```json
{
  "contract": "send-notification",
  "default": "v1",
  "recommended": "v2",
  "supported": ["v1", "v2"],
  "deprecated": ["v1"],
  "versions": {
    "v1": { "deprecated": true, "sunsetDate": "2026-12-31", "jsonSchema": { "type": "object", "...": "..." } },
    "v2": { "deprecated": false, "sunsetDate": null, "jsonSchema": { "type": "object", "...": "..." } }
  },
  "migrationGuide": "docs/API_CONTRACTS.md#versionamento-v1v2"
}
```

- `Cache-Control: public, max-age=300` e CORS da origem, para o integrador cachear sem bater na edge a cada deploy.
- Edge sem contrato registrado responde **404** `{ "error": { "code": "UNKNOWN_CONTRACT" } }` — é o caso de `dp-sync`, `mfa-session-log` e `singu-sync`, que sincronizam internamente e não têm payload de cliente.
- Sem JWT de propósito: a resposta é só o schema (nenhum dado), o mesmo conteúdo desta página, e serve justamente para descobrir o contrato antes de ter credencial.
- O JSON Schema é gerado pelo conversor próprio em `_shared/describe.ts` (cobre os tipos Zod usados no registro), sem `zod-to-json-schema` — evita uma dependência nova dentro da edge.


## OpenAPI das Edge Functions (`docs/integracoes/openapi-edges.yaml`)

O contrato de todas as 33 Edge Functions do `CONTRACT_REGISTRY` está publicado em
`docs/integracoes/openapi-edges.yaml` (OpenAPI 3.1.0), com `POST /functions/v1/<edge>`
(documentando v1 descontinuada, v2 recomendada, corpo obrigatório/opcional conforme
`OPTIONAL_BODY_CONTRACTS` e o erro 422 `ContractValidationError`) e a rota pública
`GET /functions/v1/<edge>?contract=schema` nas 30 edges cujo `index.ts` chama
`contractSchemaResponse` (`passkey-register`, `sms-callback` e `web-vitals` ainda
não publicam a rota de descoberta).

```bash
# regerar depois de mudar _shared/schemas.ts
deno run --allow-read --allow-env --allow-write scripts/contratos/gerar-openapi.ts

# conferir se o YAML commitado está em dia (também roda no Deno Contract Tests)
deno run --allow-read --allow-env scripts/contratos/gerar-openapi.ts --check
```


## Formato único de erro (HTTP 422)

Toda falha de validação retorna **sempre** a mesma estrutura:

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "A validação do payload falhou. Verifique os campos informados.",
    "fields": [
      { "field": "event", "message": "event é obrigatório", "code": "too_small" }
    ]
  },
  "meta": { "contractVersion": "v1", "timestamp": "2026-07-12T00:00:00.000Z" }
}
```

Códigos: `VALIDATION_FAILED`, `INVALID_JSON`, `UNSUPPORTED_VERSION`, `UNAUTHORIZED`, `RATE_LIMITED`, `INTERNAL_ERROR`.

## Versionamento (v1/v2)

- Resolução por precedência: header `x-contract-version` → query `?v=`/`?version=` → default `v1`.
- Regra de compatibilidade: **v2 é superset de v1** (campos novos opcionais/com default). Um payload v1 válido é sempre válido em v2 — garantido por teste.
- **Versão recomendada:** `v2` (`RECOMMENDED_VERSION`). Novas integrações devem enviar `x-contract-version: v2`.

### Estratégia de deprecação

Ciclo de vida de cada versão:

1. **Ativa** — suportada, sem avisos.
2. **Descontinuada (deprecated)** — listada em `DEPRECATED_VERSIONS`. Continua **aceita e processada normalmente**, mas toda resposta (incluindo o **erro 422**) sinaliza a deprecação:
   - **Corpo:** `meta.deprecation` com `message`, `sunsetDate`, `recommendedVersion` e `migrationGuide`.
   - **Headers (best-effort):** `Warning: 299`, `Sunset` (RFC 8594), `Deprecation: true` e `Link; rel="deprecation"`.
3. **Removida** — retirada de `SUPPORTED_VERSIONS` após a data de sunset; passa a resolver como `UNSUPPORTED_VERSION`.

**Estado atual:** `v1` está **descontinuada** (`DEPRECATION_SCHEDULE.v1.sunsetDate = 2026-12-31`) e
permanece como default por retrocompatibilidade — logo, chamadas sem header explícito recebem o aviso,
acelerando a migração para `v2`.

**O sunset de 31/12/2026 está bloqueado por medicao, não por data.** Em 16/12/2026, medido em produção
(`contract_version_usage`, 30 dias):

| Versão | Chamadas | Contratos | Última chamada |
| --- | --- | --- | --- |
| v1 | 47.242 | 21 | 16/12/2026 |
| v2 | 2.759 | 8 | 04/12/2026 |

O v1 não vem de integrador externo: vem das **chamadas internas** — o cron `invoke_edge` (Vault) chamando
`check-driver-alerts`, `new-device-alert` e `escalate-alerts` a cada 2 min, e o front via `supabase.functions.invoke`.
Nenhum dos dois manda `x-contract-version`, então caem em `DEFAULT_VERSION` (`contract.ts:20`).

**Consequência prática:** seguir o procedimento de "Como remover `v1` no sunset" desta seção derruba esses
21 contratos — inclusive o cron de alerta de motorista. Antes do sunset, um destes dois caminhos:

1. **Migrar primeiro (preferido):** o cron `invoke_edge` e o front passam a enviar `x-contract-version: v2`,
   e só depois `DEFAULT_VERSION` vira `v2`.
2. **Adiar o sunset:** mudar `DEPRECATION_SCHEDULE.v1.sunsetDate` para uma data posterior à migração.

Decisão registrada em `docs/auditorias/PENDENCIAS_DOCS_X_REALIDADE_2026-12-05.md` (FE-040, DT-05), pendente do dono.

Exemplo de `meta.deprecation` num 422 sob `v1`:

```json
{
  "error": { "code": "VALIDATION_FAILED", "message": "...", "fields": [] },
  "meta": {
    "contractVersion": "v1",
    "timestamp": "2026-07-12T00:00:00.000Z",
    "deprecation": {
      "version": "v1",
      "deprecated": true,
      "message": "A versão de contrato 'v1' está descontinuada e será removida em 2026-12-31. Migre para 'v2' ...",
      "sunsetDate": "2026-12-31",
      "recommendedVersion": "v2",
      "migrationGuide": "docs/API_CONTRACTS.md#versionamento-v1v2"
    }
  }
}
```

**Como remover `v1` no sunset:** retirar `"v1"` de `SUPPORTED_VERSIONS` e `DEPRECATED_VERSIONS`, mudar `DEFAULT_VERSION` para `v2`, promover os schemas `v2` e atualizar os testes.

### Telemetria de uso (rastreamento de integradores pendentes)

Toda requisição às Edge Functions registra a versão de contrato utilizada, permitindo medir a **proporção de chamadas em `v1`** antes de definir a data efetiva de remoção.

- **Log estruturado (sempre emitido):** cada chamada emite `{"tag":"contract_usage",...}` nos logs da função. Chamadas em versão descontinuada usam o prefixo `[DEPRECATED_CONTRACT_USAGE]` (`console.warn`) para filtragem imediata.
- **Persistência agregada (best-effort):** `trackContractUsage()` (`_shared/telemetry.ts`) chama a RPC atômica `increment_contract_usage`, que faz upsert diário na tabela `public.contract_version_usage` por `(contract_name, contract_version, usage_date)`. É *fire-and-forget*: nunca bloqueia nem quebra a resposta ao cliente.
- **Consulta (apenas admins):** `contract_version_usage` tem RLS restrito a `admin`. Exemplo — proporção de `v1` nos últimos 30 dias:

```sql
SELECT
  usage_date,
  SUM(request_count) FILTER (WHERE contract_version = 'v1')::numeric
    / NULLIF(SUM(request_count), 0) AS v1_ratio
FROM public.contract_version_usage
WHERE usage_date >= current_date - INTERVAL '30 days'
GROUP BY usage_date
ORDER BY usage_date DESC;
```

- **Builder puro/testável:** `buildContractUsageEvent(name, version)` (em `contract.ts`) monta o evento sem I/O e é coberto por testes de contrato.




## Contratos cobertos

`lalamove-webhook`, `evaluate-driver`, `send-notification`, `new-device-alert`, `route-analyzer`, `check-external-api`, `test-notification`.

## Integração numa Edge Function

```ts
import { resolveContractVersion, parseJsonBody, validateContract, errorResponse } from "../_shared/contract.ts";
import { getSchema } from "../_shared/schemas.ts";

const version = resolveContractVersion(req);
const parsed = await parseJsonBody(req, version);
if (!parsed.ok) return errorResponse(parsed, corsHeaders);

const contract = validateContract(getSchema("evaluate-driver", version), parsed.value, version);
if (!contract.ok) return errorResponse(contract, corsHeaders);
// contract.data está tipado e validado
```

## Testes

### 1. Contrato (em memória, sem I/O)

```bash
deno test --allow-net supabase/functions/_shared/contract.test.ts
```

Cobertura, gerada em laço para **todos** os contratos do registro: payload válido; campo obrigatório
ausente (ou, nos contratos de corpo opcional, corpo que não é objeto: `[]`, `"x"`, `42`, `true`); tipo
incorreto nomeando o campo; valor vazio nomeando o campo; mesmo payload inválido rejeitado com os mesmos
campos em v1 e v2; JSON malformado; compat retroativa v1→v2; resolução de versão; headers e `meta.deprecation`.
**184/184 passando** (`deno test --allow-net --allow-env supabase/functions/_shared/contract.test.ts`).

Adicionar um contrato ao registro sem fixture é **erro de tipo**: `VALID_PAYLOADS`, `WRONG_TYPE` e
`EMPTY_VALUE` são `Record<ContractName, …>`, então o TypeScript cobra o caso novo.

### 2. Integração I/O real (chama as Edge Functions IMPLANTADAS)

```bash
deno test --allow-net --allow-env --allow-read \
  supabase/functions/_shared/contract.integration.test.ts
```

Exercita cada função via HTTP contra o runtime real, validando:
- **422** — campo obrigatório ausente retorna o formato único de erro;
- **Tipos** — tipo/enum incorreto retorna 422 nomeando o campo;
- **Compat retroativa** — o mesmo payload inválido é rejeitado de forma idêntica sob os headers `v1` e `v2` (superset estrito), e um payload v1 válido continua aceito sob `v2` (funções idempotentes/read-only);
- **Segurança** — a validação HMAC da assinatura no `lalamove-webhook` precede o contrato (401 fail-closed para corpo sem assinatura válida). Não há bloqueio por IP: a origem fora das faixas conhecidas só gera warn no log, porque a Lalamove não publica os ranges do mercado BR e o 403 derrubava o registro da URL;
- **CORS** — preflight `OPTIONS` responde em todas as funções.

Efeitos colaterais são evitados: funções que disparam e-mail/IA/notificações recebem **apenas** payloads inválidos (falham antes do efeito). **27/27 passando.**

> No CI, roda no job `edge-integration-tests` (push na `main`), lendo `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` dos secrets do repositório.


## Status de integração

| Função | Integrada | Observação |
| ------------------------- | :-------: | --------------------------------------------------------------- |
| lalamove-webhook          |    ✅     | + validação HMAC da assinatura antes do contrato; IP só em log   |
| evaluate-driver           |    ✅     | —                                                                |
| send-notification         |    ✅     | inclui `metadata` opcional no schema                             |
| new-device-alert          |    ✅     | —                                                                |
| route-analyzer            |    ✅     | —                                                                |
| test-notification         |    ✅     | —                                                                |
| check-external-api        |    ✅     | —                                                                |
| geo-gateway               |    ✅     | `place_id` aceita `mapbox_id` real (até 1024)                    |
| passkey-login             |    ✅     | valida `challenge`/`credential` antes do login por WebAuthn       |
| check-driver-alerts       |    ✅     | corpo opcional (cron a cada 2 min)                               |
| escalate-alerts           |    ✅     | corpo opcional (cron a cada 5 min)                               |
| external-companies        |    ✅     | união por `action`; `table` com allowlist; `limit` ≤ 200          |
| external-db-bridge        |    ✅     | união por `operation`; `update`/`delete` exigem `filters`         |
| get-mapbox-token          |    ✅     | corpo opcional; `healthCheck` do health check do front            |
| lalamove-gateway          |    ✅     | `action` ≤ 64; `target`/`method` em enum; `x-request-id` no erro  |
| lalamove-token-refresh    |    ✅     | corpo opcional (cron horário)                                    |
| llm-wh                    |    ✅     | valida uma cópia já lida; repassa o corpo **cru** (HMAC)          |
| mcp-query                 |    ✅     | `operation` na allowlist de `mcp_introspect`; 401/403 antes       |
| login-guard               |    ✅     | união por `action` (`check`/`record`/`clear`); IP lido na edge    |
| simulate-driver-movement  |    ✅     | `replay:true` exige `fixture`; só em desenvolvimento              |
| job-worker                |    ✅     | valida só o envelope `{jobId,type,payload}` — ver nota abaixo     |
| lalamove-api              |    ✅     | união por `action`; input MESCLADO (query + corpo)                |
| lalamove-uapi             |    ✅     | união por `action` (24 ações); input mesclado (query + corpo)      |
| geo-admin                 |    ✅     | união por `action` (2 ações); `token_id` = ObjectId de 24 hex      |
| zapp-callback             |    ✅     | contrato permissivo após o HMAC; corpo fora do contrato → 200 ignorado |
| dp-sync                   |    ✅     | corpo opcional; contrato DEPOIS do gate de papel (admin/manager)  |
| singu-sync                |    ✅     | corpo opcional; contrato DEPOIS do gate de papel (admin/manager)  |
| mfa-session-log           |    ✅     | corpo opcional; contrato depois do Bearer; 401/405 no envelope    |
| telemetry-csp-report      |    ✅     | `report-uri` ou Reporting API; fora do contrato → 204 ignorado     |

**34 de 34** Edge Functions com entrada validada pela camada. `contract.test.ts` tem um teste que falha se o
registro deixar de cobrir 34 contratos, outro que falha se algum contrato do registro não for aplicado no
`index.ts` da sua edge, e as fixtures são `Record<ContractName, …>`: uma função nova sem contrato não
compila o job `Deno Contract Tests`.

Fora da camada, de propósito (lista completa em `SEM_CONTRATO_POR_DESENHO`, em
`scripts/ci/check-edge-contracts.mjs`): `eventos-inbox` — o corpo JÁ tem contrato, só não é o desta casa: o
envelope é conferido pelo kit vendorizado contra `contratos/eventos/<tipo>/v1.json`
(`PROMO_EVENTOS_CONTRATO=exigir`) e a assinatura é HMAC sobre os bytes crus; `index.ts` é cópia literal do
kit, reprovada por `scripts/check-promo-tarefas.mjs` se editada — e `eventos-despachante`, do mesmo kit, que
é chamada pelo cron sem corpo e autentica por `x-cron-secret`. As entradas `apply-fixes` e `seed-fix-rls`
não têm diretório em `supabase/functions/` (não são endpoint). O guard revoga a dispensa sozinho no dia em
que a edge passar a interpretar o corpo como JSON.

`geo-admin` roda o gate de papel **antes** de ler o corpo (etapa 206): um chamador sem papel admin recebe
401/403, não 422, e não descobre o formato do payload.

### Envelope de erro: o que já está no formato único e o que não está

A **entrada validada** é 34/34. O **envelope de saída** ainda não: o formato único
(`{error:{code,message,fields}, meta:{contractVersion,…}}`) vale nas falhas de validação (422), nos erros de
parse, nas respostas normalizadas em 25/12 e nas 5 edges internas convertidas em 26/12. O que sobra sai no
formato antigo e plano (`{ error: "texto" }`), que o front só lê pelo fallback de `src/lib/edge-error.ts`.

Medição com `node scripts/ci/edge-error-envelope-ratchet.mjs`:

| Data | Fora do envelope | Edges |
| --- | --- | --- |
| 26/12 (medição inicial) | 120 | 24 de 35 |
| 26/12 (depois das internas) | 88 | 19 de 35 |
| 26/12 (depois das externas) | **11** | **4 de 35** |

**Convertidas em 26/12, segunda rodada** (as 18 com chamador externo ou interno, uma PR só): `zapp-callback`,
`lalamove-api`, `lalamove-uapi`, `lalamove-gateway`, `simulate-driver-movement`, `evaluate-driver`,
`lalamove-webhook`, `sms-callback`, `route-analyzer`, `external-companies`, `external-db-bridge`,
`dp-sync`, `escalate-alerts`, `lalamove-token-refresh`, `new-device-alert`, `send-manual-message`,
`send-notification`, `singu-sync`.

Três consumidores leem o corpo de 4xx/5xx **na mão**, sem passar por `parseEdgeError`, e por isso ditaram
o formato de cada conversão:

- `src/lib/lalamove-api.ts:161` (`invokeAdminAction`) lia `body2?.message ?? body2?.error`. Com o envelope,
  `message` some do topo e `error` vira objeto: a tela `/settings/uapi` mostraria `[object Object]`.
  Passou a usar `parseEdgeError`, que lê as duas formas.
- `src/hooks/useSendManualMessage.ts:48` exige `typeof body.outcome === 'string'`. Por isso
  `send-manual-message` responde `{ ...payload, ...buildErrorBody(...) }`: `outcome`/`reason` continuam no
  topo, ao lado do envelope.
- `src/pages/LiveMapPage.tsx:102` compara `body?.code === 'SIMULATION_DISABLED'` para separar os dois 403
  de `simulate-driver-movement` (ambiente × permissão). O helper dessa edge ganhou um parâmetro `extra`
  só para manter esse `code` no topo.

**Convertidas em 26/12, primeira rodada** (consumidas só pelo front — nenhum caller externo, e as citações em `supabase/migrations/`
são comentário, não invocação): `geo-admin`, `get-mapbox-token`, `login-guard`, `passkey-login`,
`passkey-register`. Cada uma ganhou um helper `erro(req, message, status)` que monta o envelope com
`buildErrorBody` e tira o código de `errorCodeForStatus` (mapa único em `_shared/contract.ts`:
401→UNAUTHORIZED, 403→FORBIDDEN, 422→VALIDATION_FAILED, 429→RATE_LIMITED, 5xx→INTERNAL_ERROR, demais
4xx→INVALID_REQUEST). `contract.test.ts` tem um teste que falha se qualquer uma voltar ao formato plano.

**As 11 que ficam não são resposta plana nenhuma** — 7 são falso positivo do próprio guarda e 4 são
resposta sem corpo, de propósito:

| Onde | O que é | Por que fica |
| --- | --- | --- |
| `lalamove-api` 407, 419, 702 | objeto `ApiResult` interno de `lalamoveRequest()`/`createQuotation()` | não é `Response`; vira corpo só no pass-through final, que serve 2xx pelo mesmo caminho |
| `lalamove-api` 516 | `return { error, status: 404, not_found: true }` | `not_found` é lido por `syncActiveOrders` e testado em `sync-404-encerra.test.ts` |
| `lalamove-api` 514, `lalamove-gateway` 361, `lalamove-uapi` 315 | `persistRateLimit(...)`, `recordGatewayTelemetry(...)`, `recordQueryTelemetry(...)` | `status:` é argumento de telemetria, não de resposta — no gateway a resposta logo abaixo já é `erro(...)` |
| `telemetry-csp-report` 33, 36, 40, 44 | `new Response(null, { status })` | endpoint de beacon: o navegador descarta o corpo, e inventar JSON só para satisfazer o guarda seria ruído |

O guarda usa janela de 13 linhas acima e 2 abaixo da linha com `status:`/`json(`, então uma chamada de
telemetria com `status: 5xx` três linhas antes do `return` cai como falso positivo. A precisão do guarda
é dívida conhecida; o ratchet continua funcionando, porque uma resposta plana NOVA faz a contagem por
edge subir e reprova igual.

O ratchet congela a dívida: a contagem **por edge** não pode crescer e nenhuma edge nova pode entrar na
lista. Baseline em `scripts/ci/edge-error-envelope-baseline.json`; para travar uma melhoria,
`--update-baseline`. Roda no job `Guardas de qualidade`.

### Entrada mesclada: query + corpo (`lalamove-api`, `lalamove-uapi`)

Nessas duas funções `action` e os identificadores podem chegar pela **query**, e é assim que todo o tráfego da
`lalamove-gateway` chega: GET sem corpo, com `?action=...` (`lalamove-gateway/index.ts:295,306,322`). Por isso o
contrato é validado sobre o input **mesclado** — `{ ...corpo, ...query }`, com a query vencendo, como já era a
precedência antes da camada. Validar apenas o corpo transformaria 100% desse tráfego em 422, incluindo o cartão
de status do dashboard (consulta a cada 60 s) e o cancelamento de pedido. Há testes que travam esse formato.

### `job-worker`: contrato de envelope, regras de negócio dentro do worker

O contrato valida `{ jobId, type, payload }` e nada além disso. As regras por tipo (`pod_fetch` exige `orderId`,
`geo_backfill` exige endereços, tipo desconhecido) continuam como exceção **dentro** de `processJob`, porque um
422 devolvido antes dele não passa por `mark_job_failed` e `mark_job_processing` não incrementa `attempts`
(`supabase/migrations/20261122120200_job_queue_system.sql:105-111`): o job ficaria em loop PROCESSING→PENDING
para sempre. Quando o envelope é rejeitado e há `jobId`, a função chama `mark_job_failed` antes de responder 422,
para a linha não ficar presa nos 10 minutos de limbo.

### Contratos de corpo opcional

`OPTIONAL_BODY_CONTRACTS` (em `schemas.ts`) lista os contratos cuja Edge Function **não lê a entrada**
(workers de cron, health check, telas que invocam sem payload). Para eles `{}` é válido e o contrato garante
apenas que o corpo seja um objeto JSON: array, string ou número agora devolvem 422 em vez de seguir adiante.

### Onde o contrato roda em relação à autenticação

Nas funções com gate de segurança (`lalamove-webhook` com IP/HMAC, `external-db-bridge` e `mcp-query` com
JWT e papel), o contrato roda **depois** do gate: origem não autorizada continua recebendo 401/403, nunca um
422 que revelaria o formato esperado do payload.
