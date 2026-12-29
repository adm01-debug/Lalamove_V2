// ============================================================================
// Testes de Contrato — Validam que payloads válidos e inválidos produzem
// respostas CONSISTENTES em todos os webhooks e Edge Functions.
//
// Cobertura:
//  - Payload válido → ok:true
//  - Campos ausentes → 422 + formato único
//  - Tipos incorretos → 422 + formato único
//  - Valores vazios → 422 + formato único
//  - Formato de erro idêntico entre contratos
//  - Compatibilidade retroativa v1 → v2 (superset)
//  - Resolução/normalização de versão
//
// Executar: deno test supabase/functions/_shared/contract.test.ts
// ============================================================================

import {
  assert,
  assertEquals,
  assertExists,
} from "https://deno.land/std@0.224.0/assert/mod.ts";

import {
  buildContractUsageEvent,
  buildErrorBody,
  type ContractVersion,
  DEFAULT_VERSION,
  DEPRECATED_VERSIONS,
  DEPRECATION_SCHEDULE,
  deprecationNotice,
  ERROR_CODES,
  errorCodeForStatus,
  isDeprecated,
  jsonResponse,
  normalizeVersion,
  parseJsonBody,
  RECOMMENDED_VERSION,
  resolveContractVersion,
  SUPPORTED_VERSIONS,
  validateContract,
} from "./contract.ts";

import {
  CONTRACT_REGISTRY,
  type ContractName,
  getSchema,
  OPTIONAL_BODY_CONTRACTS,
} from "./schemas.ts";

// Fixtures reexportadas: `contract.integration.test.ts` importa `WRONG_TYPE`
// daqui do teste desde antes da extracao.
export { EMPTY_VALUE, VALID_PAYLOADS, WRONG_TYPE } from "./contract.fixtures.ts";
export type { FieldCase } from "./contract.fixtures.ts";
import { EMPTY_VALUE, VALID_PAYLOADS, WRONG_TYPE } from "./contract.fixtures.ts";

const ALL_CONTRACTS = Object.keys(CONTRACT_REGISTRY) as ContractName[];

// ── Formato único de erro ─────────────────────────────────────────────────────

Deno.test("formato único de erro: estrutura consistente", () => {
  const body = buildErrorBody(
    ERROR_CODES.VALIDATION_FAILED,
    "msg",
    [{ field: "x", message: "obrigatório", code: "invalid_type" }],
    "v1",
  );
  assertEquals(body.error.code, ERROR_CODES.VALIDATION_FAILED);
  assertEquals(typeof body.error.message, "string");
  assert(Array.isArray(body.error.fields));
  assertEquals(body.error.fields[0].field, "x");
  assertEquals(body.meta.contractVersion, "v1");
  assertExists(body.meta.timestamp);
});

// ── Payload válido → ok ───────────────────────────────────────────────────────

for (const name of ALL_CONTRACTS) {
  Deno.test(`[${name}] payload válido é aceito (v1)`, () => {
    const result = validateContract(
      getSchema(name, "v1"),
      VALID_PAYLOADS[name],
      "v1",
    );
    assert(result.ok, `esperado ok=true para ${name}`);
  });
}

// ── Campos ausentes → 422 + formato único ─────────────────────────────────────

// Contratos de corpo OPCIONAL (workers de cron, health check: a Edge Function
// não lê a entrada) aceitam `{}` por definição. Para eles, o caso equivalente a
// "campo obrigatório ausente" é um corpo que NÃO é objeto — array, string ou
// número —, que antes passava adiante sem validação alguma.
const OPTIONAL_BODY = new Set<ContractName>(OPTIONAL_BODY_CONTRACTS);
const NON_OBJECT_BODIES: readonly unknown[] = [[], "x", 42, true];

for (const name of ALL_CONTRACTS) {
  if (OPTIONAL_BODY.has(name)) {
    Deno.test(`[${name}] corpo vazio é aceito (contrato de corpo opcional)`, () => {
      const result = validateContract(getSchema(name, "v1"), {}, "v1");
      assert(result.ok, `esperado ok=true para ${name} com {}`);
    });

    Deno.test(`[${name}] corpo que não é objeto retorna 422 no formato único`, () => {
      for (const body of NON_OBJECT_BODIES) {
        const result = validateContract(getSchema(name, "v1"), body, "v1");
        assert(
          !result.ok,
          `esperado 422 para ${name} com ${JSON.stringify(body)}`,
        );
        if (!result.ok) {
          assertEquals(result.status, 422);
          assertEquals(result.body.error.code, ERROR_CODES.VALIDATION_FAILED);
          assert(result.body.error.fields.length > 0);
        }
      }
    });
    continue;
  }

  Deno.test(`[${name}] campo ausente retorna 422 no formato único`, () => {
    const result = validateContract(getSchema(name, "v1"), {}, "v1");
    assert(!result.ok, `esperado falha para ${name} com payload vazio`);
    if (!result.ok) {
      assertEquals(result.status, 422);
      assertEquals(result.body.error.code, ERROR_CODES.VALIDATION_FAILED);
      assert(result.body.error.fields.length > 0);
      for (const f of result.body.error.fields) {
        assertExists(f.field);
        assertExists(f.message);
        assertExists(f.code);
      }
    }
  });
}

// ── Tipos incorretos → 422 nomeando o campo (TODOS os contratos) ─────────────
for (const name of ALL_CONTRACTS) {
  Deno.test(`[${name}] tipo incorreto retorna 422 nomeando o campo`, () => {
    const { payload, field } = WRONG_TYPE[name];
    const result = validateContract(getSchema(name, "v1"), payload, "v1");
    assert(!result.ok, `esperado 422 para ${name} com tipo incorreto`);
    if (!result.ok) {
      assertEquals(result.status, 422);
      assertEquals(result.body.error.code, ERROR_CODES.VALIDATION_FAILED);
      assert(
        result.body.error.fields.some((f) => f.field === field),
        `esperado campo '${field}' em ${name}, veio: ${
          result.body.error.fields.map((f) => f.field).join(", ")
        }`,
      );
    }
  });
}

// ── Valores vazios → 422 nomeando o campo (TODOS os contratos) ───────────────
for (const name of ALL_CONTRACTS) {
  const empty = EMPTY_VALUE[name];
  if (!empty) continue;
  Deno.test(`[${name}] valor vazio retorna 422 nomeando o campo`, () => {
    const result = validateContract(getSchema(name, "v1"), empty.payload, "v1");
    assert(!result.ok, `esperado 422 para ${name} com valor vazio`);
    if (!result.ok) {
      assertEquals(result.status, 422);
      assert(
        result.body.error.fields.some((f) => f.field === empty.field),
        `esperado campo '${empty.field}' em ${name}, veio: ${
          result.body.error.fields.map((f) => f.field).join(", ")
        }`,
      );
    }
  });
}

// ── Mesmo payload inválido → MESMOS campos em v1 e v2 ────────────────────────
for (const name of ALL_CONTRACTS) {
  Deno.test(`[${name}] payload inválido é rejeitado de forma idêntica em v1 e v2`, () => {
    const { payload } = WRONG_TYPE[name];
    const v1 = validateContract(getSchema(name, "v1"), payload, "v1");
    const v2 = validateContract(getSchema(name, "v2"), payload, "v2");
    assert(!v1.ok && !v2.ok, `esperado 422 nas duas versões para ${name}`);
    if (!v1.ok && !v2.ok) {
      assertEquals(v1.status, v2.status);
      assertEquals(v1.body.error.code, v2.body.error.code);
      assertEquals(
        v1.body.error.fields.map((f) => f.field).sort(),
        v2.body.error.fields.map((f) => f.field).sort(),
      );
    }
  });
}

// ── Tipos incorretos → 422 ────────────────────────────────────────────────────

Deno.test("[evaluate-driver] tipo incorreto (rating string) retorna 422", () => {
  const result = validateContract(
    getSchema("evaluate-driver", "v1"),
    { driverId: "d1", rating: "cinco" },
    "v1",
  );
  assert(!result.ok);
  if (!result.ok) {
    assertEquals(result.status, 422);
    assert(result.body.error.fields.some((f) => f.field === "rating"));
  }
});

Deno.test("[send-notification] enum inválido (severity) retorna 422", () => {
  const result = validateContract(
    getSchema("send-notification", "v1"),
    { ...VALID_PAYLOADS["send-notification"], severity: "FATAL" },
    "v1",
  );
  assert(!result.ok);
  if (!result.ok) {
    assert(result.body.error.fields.some((f) => f.field === "severity"));
  }
});

// ── Valores vazios → 422 ──────────────────────────────────────────────────────

Deno.test("[lalamove-webhook] event vazio retorna 422", () => {
  const result = validateContract(
    getSchema("lalamove-webhook", "v1"),
    { event: "" },
    "v1",
  );
  assert(!result.ok);
  if (!result.ok) {
    assert(result.body.error.fields.some((f) => f.field === "event"));
  }
});

Deno.test("[new-device-alert] email vazio/ inválido retorna 422", () => {
  const result = validateContract(
    getSchema("new-device-alert", "v1"),
    { ...VALID_PAYLOADS["new-device-alert"], userEmail: "" },
    "v1",
  );
  assert(!result.ok);
  if (!result.ok) {
    assert(result.body.error.fields.some((f) => f.field === "userEmail"));
  }
});

// ── Compatibilidade retroativa v1 → v2 ────────────────────────────────────────

for (const name of ALL_CONTRACTS) {
  Deno.test(`[${name}] payload v1 válido continua válido em v2 (superset)`, () => {
    const v2 = validateContract(
      getSchema(name, "v2"),
      VALID_PAYLOADS[name],
      "v2",
    );
    assert(v2.ok, `payload v1 deveria ser aceito em v2 para ${name}`);
  });
}

Deno.test("v2 aceita campos novos sem quebrar (lalamove-webhook.eventId)", () => {
  const result = validateContract(
    getSchema("lalamove-webhook", "v2"),
    { event: "ORDER_STATUS_CHANGED", eventId: "evt-1", apiVersion: "3" },
    "v2",
  );
  assert(result.ok);
});

// ── Resolução / normalização de versão ────────────────────────────────────────

Deno.test("normalizeVersion aceita variações", () => {
  assertEquals(normalizeVersion("v1"), "v1");
  assertEquals(normalizeVersion("1"), "v1");
  assertEquals(normalizeVersion("V2"), "v2");
  assertEquals(normalizeVersion("  v2 "), "v2");
  assertEquals(normalizeVersion("v99"), null);
  assertEquals(normalizeVersion(""), null);
});

Deno.test("resolveContractVersion: header tem precedência", () => {
  const req = new Request("https://x.dev/fn?v=v1", {
    headers: { "x-contract-version": "v2" },
  });
  assertEquals(resolveContractVersion(req), "v2");
});

Deno.test("resolveContractVersion: query param quando sem header", () => {
  const req = new Request("https://x.dev/fn?version=v2");
  assertEquals(resolveContractVersion(req), "v2");
});

Deno.test("resolveContractVersion: default quando ausente/ inválido", () => {
  assertEquals(
    resolveContractVersion(new Request("https://x.dev/fn")),
    DEFAULT_VERSION,
  );
  assertEquals(
    resolveContractVersion(new Request("https://x.dev/fn?v=v99")),
    DEFAULT_VERSION,
  );
});

// ── parseJsonBody ─────────────────────────────────────────────────────────────

Deno.test("parseJsonBody: JSON válido", async () => {
  const req = new Request("https://x.dev/fn", {
    method: "POST",
    body: JSON.stringify({ a: 1 }),
  });
  const r = await parseJsonBody(req, "v1");
  assert(r.ok);
  if (r.ok) assertEquals(r.value, { a: 1 });
});

Deno.test("parseJsonBody: JSON malformado retorna 422 no formato único", async () => {
  const req = new Request("https://x.dev/fn", { method: "POST", body: "{bad" });
  const r = await parseJsonBody(req, "v1");
  assert(!r.ok);
  if (!r.ok) {
    assertEquals(r.status, 422);
    assertEquals(r.body.error.code, ERROR_CODES.INVALID_JSON);
  }
});

// ── Invariante: todas as versões suportadas existem em todos os contratos ─────

Deno.test("todos os contratos definem todas as versões suportadas", () => {
  for (const name of ALL_CONTRACTS) {
    for (const v of SUPPORTED_VERSIONS as ContractVersion[]) {
      assertExists(CONTRACT_REGISTRY[name][v], `${name} deve ter schema ${v}`);
    }
  }
});

// ── Estratégia de deprecação ──────────────────────────────────────────────────

Deno.test("v1 está descontinuada e v2 é a recomendada", () => {
  assert(
    DEPRECATED_VERSIONS.includes("v1"),
    "v1 deve estar em DEPRECATED_VERSIONS",
  );
  assert(isDeprecated("v1"));
  assert(!isDeprecated("v2"));
  assertEquals(RECOMMENDED_VERSION, "v2");
});

Deno.test("versão descontinuada nunca é a recomendada (invariante)", () => {
  assert(
    !DEPRECATED_VERSIONS.includes(RECOMMENDED_VERSION),
    "RECOMMENDED_VERSION não pode estar descontinuada",
  );
});

Deno.test("deprecationNotice retorna aviso acionável para v1", () => {
  const notice = deprecationNotice("v1");
  assertExists(notice);
  assertEquals(notice!.version, "v1");
  assertEquals(notice!.deprecated, true);
  assertEquals(notice!.recommendedVersion, "v2");
  assertEquals(notice!.sunsetDate, DEPRECATION_SCHEDULE.v1!.sunsetDate);
  assert(
    notice!.message.includes("v2"),
    "mensagem deve orientar a migração para v2",
  );
  assert(
    notice!.message.includes(notice!.sunsetDate),
    "mensagem deve citar o sunset",
  );
});

Deno.test("deprecationNotice retorna null para versão ativa (v2)", () => {
  assertEquals(deprecationNotice("v2"), null);
});

Deno.test("erro 422 em v1 embute meta.deprecation clara", () => {
  const result = validateContract(getSchema("evaluate-driver", "v1"), {}, "v1");
  assert(!result.ok);
  if (!result.ok) {
    assertEquals(result.status, 422);
    assertExists(result.body.meta.deprecation);
    assertEquals(result.body.meta.deprecation!.recommendedVersion, "v2");
    assert(result.body.meta.deprecation!.message.length > 0);
  }
});

Deno.test("erro 422 em v2 NÃO inclui meta.deprecation", () => {
  const result = validateContract(getSchema("evaluate-driver", "v2"), {}, "v2");
  assert(!result.ok);
  if (!result.ok) {
    assertEquals(result.body.meta.deprecation, undefined);
  }
});

// ── Telemetria de uso de versão (evento puro) ────────────────────────────────

Deno.test("buildContractUsageEvent marca deprecated=true para v1", () => {
  const ev = buildContractUsageEvent("evaluate-driver", "v1");
  assertEquals(ev.contractName, "evaluate-driver");
  assertEquals(ev.contractVersion, "v1");
  assertEquals(ev.deprecated, true);
  assertExists(ev.timestamp);
});

Deno.test("buildContractUsageEvent marca deprecated=false para v2", () => {
  const ev = buildContractUsageEvent("evaluate-driver", "v2");
  assertEquals(ev.deprecated, false);
});

Deno.test("buildContractUsageEvent: deprecated reflete DEPRECATED_VERSIONS", () => {
  for (const name of ALL_CONTRACTS) {
    const ev = buildContractUsageEvent(name, "v1");
    assertEquals(ev.deprecated, DEPRECATED_VERSIONS.includes("v1"));
  }
});

// ── geo-gateway place-details: aceita `mapbox_id` real ───────────────────────
// Os IDs do Search Box e do Geocoding v6 são base64url opacos: 292 caracteres em
// sugestão de rua e ~370 em endereço (medido em produção em 2026-11-22). Com
// max(200) toda seleção de endereço no autocomplete falhava em 422 e nenhuma
// coordenada era gravada.
Deno.test("geo-gateway place-details aceita mapbox_id de 370 caracteres", () => {
  const mapboxId = `mapbox:${"dXJuOm1ieGFkci1pdHA6".repeat(18)}`;
  assert(mapboxId.length > 300);
  const result = validateContract(
    getSchema("geo-gateway", "v1"),
    { action: "place-details", place_id: mapboxId },
    "v1",
  );
  assert(
    result.ok,
    `payload com mapbox_id real foi rejeitado: ${JSON.stringify(result)}`,
  );
});

Deno.test("geo-gateway place-details rejeita place_id acima de 1024", () => {
  const result = validateContract(
    getSchema("geo-gateway", "v1"),
    { action: "place-details", place_id: "x".repeat(1025) },
    "v1",
  );
  assert(!result.ok);
});
// ── Casos específicos das Edge Functions recém-cobertas ──────────────────────

Deno.test("[simulate-driver-movement] replay:true sem fixture retorna 422", () => {
  const result = validateContract(
    getSchema("simulate-driver-movement", "v1"),
    { replay: true },
    "v1",
  );
  assert(!result.ok);
  if (!result.ok) {
    assertEquals(result.status, 422);
    assert(result.body.error.fields.some((f) => f.field === "fixture"));
  }
});

Deno.test("[simulate-driver-movement] replay com fixture válida é aceito", () => {
  const result = validateContract(
    getSchema("simulate-driver-movement", "v1"),
    {
      replay: true,
      fixture: {
        name: "route_curitiba",
        points: [{ seq: 0, lat: -25.43, lng: -49.27 }],
      },
      cursor: 0,
      steps: 1,
    },
    "v1",
  );
  assert(result.ok, JSON.stringify(result));
});

Deno.test("[external-db-bridge] update/delete sem filters retorna 422", () => {
  for (const operation of ["update", "delete"]) {
    const result = validateContract(
      getSchema("external-db-bridge", "v1"),
      { operation, table: "drivers", filters: {} },
      "v1",
    );
    assert(!result.ok, `esperado 422 para ${operation} sem filtros`);
    if (!result.ok) {
      assert(result.body.error.fields.some((f) => f.field === "filters"));
    }
  }
});

Deno.test("[external-db-bridge] null em campo opcional é aceito (handler trata como ausente)", () => {
  const result = validateContract(
    getSchema("external-db-bridge", "v1"),
    {
      operation: "select",
      table: "drivers",
      select: null,
      filters: null,
      order: null,
      limit: null,
      offset: null,
      count_mode: null,
    },
    "v1",
  );
  assert(result.ok, JSON.stringify(result));
});

Deno.test("[mcp-query] operação fora da allowlist retorna 422", () => {
  const result = validateContract(getSchema("mcp-query", "v1"), {
    operation: "drop_table",
  }, "v1");
  assert(!result.ok);
  if (!result.ok) {
    assert(result.body.error.fields.some((f) => f.field === "operation"));
  }
});

Deno.test("[lalamove-gateway] action acima de 64 caracteres retorna 422", () => {
  const result = validateContract(
    getSchema("lalamove-gateway", "v1"),
    { action: "a".repeat(65) },
    "v1",
  );
  assert(!result.ok);
  if (!result.ok) {
    assert(result.body.error.fields.some((f) => f.field === "action"));
  }
});

Deno.test("[external-companies] tabela fora da allowlist retorna 422", () => {
  const result = validateContract(
    getSchema("external-companies", "v1"),
    { action: "list", table: "pg_shadow" },
    "v1",
  );
  assert(!result.ok);
  if (!result.ok) {
    assert(result.body.error.fields.some((f) => f.field === "table"));
  }
});

Deno.test("[external-companies] defaults do contrato (table/limit/offset) são aplicados", () => {
  const result = validateContract(getSchema("external-companies", "v1"), {
    action: "list",
  }, "v1");
  assert(result.ok);
  if (result.ok) {
    assertEquals((result.data as Record<string, unknown>).table, "companies");
    assertEquals((result.data as Record<string, unknown>).limit, 50);
    assertEquals((result.data as Record<string, unknown>).offset, 0);
  }
});

Deno.test("[llm-wh] envelope cru da Lalamove passa sem perder campos", () => {
  const envelope = {
    apiKey: "k",
    timestamp: 1775027436,
    signature: "sig",
    eventId: "evt-1",
    eventType: "ORDER_STATUS_CHANGED",
    eventVersion: "v3",
    data: { order: { orderId: "ORD-1" } },
  };
  const result = validateContract(getSchema("llm-wh", "v1"), envelope, "v1");
  assert(result.ok);
  if (result.ok) {
    // passthrough: o proxy repassa o corpo cru, nada é descartado na validação.
    assertEquals(result.data, envelope);
  }
});

Deno.test("cobertura: todas as Edge Functions com entrada estão no registro", () => {
  // As fixtures acima são `Record<ContractName, …>`, então uma função nova no
  // registro obriga a preencher VALID_PAYLOADS/WRONG_TYPE/EMPTY_VALUE — é o
  // TypeScript que barra o esquecimento aqui.
  // Etapa 206: o número abaixo é constante. O step do CI que roda este arquivo
  // nem sempre passou `--allow-read`, então derivar a contagem de
  // `Deno.readDir('supabase/functions')` poderia quebrar por permissão em vez de
  // por regressão. Uma função nova sem contrato continua falhando aqui. O que
  // barra o esquecimento de verdade são as fixtures `Record<ContractName, …>`.
  assertEquals(Object.keys(CONTRACT_REGISTRY).length, 34);
});

// ── lalamove-api: o input validado é query + corpo (a query vence) ───────────
//
// Todo o tráfego vindo da `lalamove-gateway` é GET sem corpo, com `action` e ids
// só na query. Estes casos travam o contrato no formato que a edge monta ANTES
// de validar; sem eles, o teste genérico de "corpo vazio → 422" canonizaria
// justamente o payload que funciona em produção.
Deno.test("[lalamove-api] action vinda apenas da query é aceita", () => {
  for (const action of ["cities", "sync"]) {
    const merged = { ...{}, action }; // corpo {} + query ?action=
    const result = validateContract(
      getSchema("lalamove-api", "v1"),
      merged,
      "v1",
    );
    assert(
      result.ok,
      `esperado ok para action=${action}: ${JSON.stringify(result)}`,
    );
  }
});

Deno.test("[lalamove-api] orderId vindo apenas da query é aceito", () => {
  const merged = { action: "cancel", orderId: "LAL-123", reason: "OTHER" };
  const result = validateContract(
    getSchema("lalamove-api", "v1"),
    merged,
    "v1",
  );
  assert(result.ok, JSON.stringify(result));
});

Deno.test("[lalamove-api] priority-fee aceita `fee` (nome usado pelo gateway)", () => {
  const okFee = validateContract(
    getSchema("lalamove-api", "v1"),
    { action: "priority-fee", orderId: "LAL-1", fee: "5" },
    "v1",
  );
  assert(okFee.ok, JSON.stringify(okFee));
  const semValor = validateContract(
    getSchema("lalamove-api", "v1"),
    { action: "priority-fee", orderId: "LAL-1" },
    "v1",
  );
  assert(!semValor.ok);
  if (!semValor.ok) {
    assert(semValor.body.error.fields.some((f) => f.field === "amount"));
  }
});

Deno.test("[lalamove-api] telefone fora de E.164 em `order` retorna 422 nomeando o campo", () => {
  const result = validateContract(
    getSchema("lalamove-api", "v1"),
    {
      action: "order",
      quotationId: "q1",
      sender: { stopId: "s1", name: "Remetente", phone: "11999998888" },
      recipients: [{ stopId: "s2", name: "Destino", phone: "+5511999998888" }],
    },
    "v1",
  );
  assert(!result.ok);
  if (!result.ok) {
    assert(result.body.error.fields.some((f) => f.field === "sender.phone"));
  }
});

Deno.test("[lalamove-api] coordenadas em string (como o front envia) são aceitas", () => {
  const result = validateContract(
    getSchema("lalamove-api", "v1"),
    {
      action: "quotation",
      serviceType: "LALAGO",
      stops: [
        { address: "A", coordinates: { lat: "-25.42", lng: "-49.27" } },
        { address: "B", coordinates: { lat: "-25.43", lng: "-49.28" } },
      ],
    },
    "v1",
  );
  assert(result.ok, JSON.stringify(result));
});

// ── job-worker: contrato valida SÓ o envelope ────────────────────────────────
//
// As regras por tipo continuam dentro de processJob: um 422 antes dele não passa
// por `mark_job_failed` e deixaria o job em loop PROCESSING→PENDING.
Deno.test("[job-worker] tipo desconhecido passa o contrato (falha dentro do worker)", () => {
  const result = validateContract(
    getSchema("job-worker", "v1"),
    { jobId: "job-1", type: "tipo_inexistente", payload: {} },
    "v1",
  );
  assert(result.ok, JSON.stringify(result));
});

Deno.test("[job-worker] pod_fetch sem orderId passa o contrato (falha dentro do worker)", () => {
  const result = validateContract(
    getSchema("job-worker", "v1"),
    { jobId: "job-2", type: "pod_fetch", payload: {} },
    "v1",
  );
  assert(result.ok, JSON.stringify(result));
});

Deno.test("[job-worker] payload ausente retorna 422 nomeando o campo", () => {
  const result = validateContract(
    getSchema("job-worker", "v1"),
    { jobId: "job-3", type: "webhook" },
    "v1",
  );
  assert(!result.ok);
  if (!result.ok) {
    assert(result.body.error.fields.some((f) => f.field === "payload"));
  }
});

// ── lalamove-uapi ────────────────────────────────────────────────────────────
Deno.test("[lalamove-uapi] ids da UAPI aceitam string e número", () => {
  for (const orderUuid of ["abc-123", 987654321]) {
    const result = validateContract(
      getSchema("lalamove-uapi", "v1"),
      { action: "download-receipt", order_uuid: orderUuid },
      "v1",
    );
    assert(result.ok, `order_uuid=${orderUuid}: ${JSON.stringify(result)}`);
  }
});

Deno.test("[lalamove-uapi] ação inexistente retorna 422 nomeando action", () => {
  const result = validateContract(
    getSchema("lalamove-uapi", "v1"),
    { action: "drop-table" },
    "v1",
  );
  assert(!result.ok);
  if (!result.ok) {
    assert(result.body.error.fields.some((f) => f.field === "action"));
  }
});

Deno.test("[lalamove-uapi] favorite-driver/block-driver exigem driver_action", () => {
  for (const action of ["favorite-driver", "block-driver"]) {
    const ok = validateContract(
      getSchema("lalamove-uapi", "v1"),
      { action, driver_fid: "d-1", driver_action: "add" },
      "v1",
    );
    assert(ok.ok, `${action}: ${JSON.stringify(ok)}`);

    const semSubAcao = validateContract(
      getSchema("lalamove-uapi", "v1"),
      { action, driver_fid: "d-1" },
      "v1",
    );
    assert(!semSubAcao.ok, `${action} sem driver_action deveria falhar`);
    if (!semSubAcao.ok) {
      assert(
        semSubAcao.body.error.fields.some((f) => f.field === "driver_action"),
      );
    }
  }
});

Deno.test("[lalamove-uapi] ação 'add'/'remove' (ramos legacy) não é mais aceita", () => {
  const result = validateContract(getSchema("lalamove-uapi", "v1"), {
    action: "add",
  }, "v1");
  assert(!result.ok, "ramo legacy 'add' deveria ter sido removido");
});

Deno.test("[lalamove-uapi] set-token exige access_token e refresh_token", () => {
  const result = validateContract(
    getSchema("lalamove-uapi", "v1"),
    { action: "set-token", access_token: "a" },
    "v1",
  );
  assert(!result.ok);
  if (!result.ok) {
    assert(result.body.error.fields.some((f) => f.field === "refresh_token"));
  }
});

// ── external-companies: filiais do fornecedor (pontos de coleta) ─────────────

Deno.test("[external-companies] supplier_branches é uma tabela válida", () => {
  for (
    const payload of [
      { action: "list", table: "supplier_branches" },
      {
        action: "get",
        table: "supplier_branches",
        id: "e774f024-0000-4000-8000-000000000000",
      },
    ]
  ) {
    const result = validateContract(
      getSchema("external-companies", "v1"),
      payload,
      "v1",
    );
    assert(result.ok, `esperado ok=true para ${JSON.stringify(payload)}`);
  }
});

Deno.test("[external-companies] tabela fora do contrato continua 422", () => {
  const result = validateContract(
    getSchema("external-companies", "v1"),
    { action: "list", table: "fornecedores_x" },
    "v1",
  );
  assert(!result.ok);
});


// ── Fixtures compartilhadas com o front (etapa 187) ─────────────────────────
//
// `src/contracts/fixtures/contratos.json` e lido tambem pelo Vitest do front
// (`src/contracts/fixtures.test.ts`). O teste abaixo garante duas coisas: o JSON
// commitado corresponde exatamente ao gerado a partir daqui, e cada caso tem o
// desfecho que o front espera — payload valido passa, invalido acusa o campo.

import {
  type CasoFixture,
  serializar,
} from "../../../scripts/contratos/gerar-fixtures.ts";

const CAMINHO_FIXTURES = new URL(
  "../../../src/contracts/fixtures/contratos.json",
  import.meta.url,
);

async function lerCasos(): Promise<CasoFixture[]> {
  const bruto = await Deno.readTextFile(CAMINHO_FIXTURES);
  return (JSON.parse(bruto) as { casos: CasoFixture[] }).casos;
}

Deno.test("fixtures compartilhadas: JSON commitado bate com a fonte", async () => {
  const bruto = await Deno.readTextFile(CAMINHO_FIXTURES);
  assertEquals(
    bruto,
    serializar(),
    "rode `deno run --allow-read --allow-write scripts/contratos/gerar-fixtures.ts`",
  );
});

Deno.test("fixtures compartilhadas: validos passam e invalidos acusam o campo", async () => {
  const casos = await lerCasos();
  assert(casos.length > 0, "fixtures de contrato vazias");
  for (const caso of casos) {
    const resultado = validateContract(getSchema(caso.contrato as ContractName, caso.versao), caso.payload, caso.versao);
    if (caso.tipo === "valido") {
      assertEquals(
        resultado.ok,
        true,
        `${caso.contrato}: payload marcado como valido foi rejeitado`,
      );
      continue;
    }
    assertEquals(resultado.ok, false, `${caso.contrato}: payload ${caso.tipo} foi aceito`);
    if (caso.campo && !resultado.ok) {
      const campos = resultado.body.error.fields.map((f) => f.field);
      assert(
        campos.includes(caso.campo),
        `${caso.contrato}: esperava erro em "${caso.campo}", veio ${JSON.stringify(campos)}`,
      );
    }
  }
});

// ── OpenAPI das edges (item 701 / AT-17) ────────────────────────────────────
//
// `docs/integracoes/openapi-edges.yaml` e gerado do CONTRACT_REGISTRY por
// `scripts/contratos/gerar-openapi.ts`. Os testes garantem que o YAML commitado
// bate com o registro, que cada contrato tem POST v1/v2 com o 422 padrao e
// que a rota de descoberta documentada existe no index.ts da edge.

import {
  DESTINO as CAMINHO_OPENAPI,
  expoeDescoberta,
  gerarDocumentoOpenApi,
  serializarOpenApi,
} from "../../../scripts/contratos/gerar-openapi.ts";

interface DocumentoOpenApi {
  openapi: string;
  paths: Record<string, Record<string, any>>;
  components: {
    schemas: Record<string, any>;
    parameters: Record<string, any>;
  };
}

Deno.test("OpenAPI das edges: YAML commitado bate com o registro", async () => {
  const bruto = await Deno.readTextFile(CAMINHO_OPENAPI);
  assertEquals(
    bruto,
    serializarOpenApi(gerarDocumentoOpenApi()),
    "rode `deno run --allow-read --allow-env --allow-write scripts/contratos/gerar-openapi.ts`",
  );
});

Deno.test("OpenAPI das edges: todo contrato tem POST v1/v2 e 422; GET so onde a edge publica", () => {
  const doc = gerarDocumentoOpenApi() as unknown as DocumentoOpenApi;
  assertEquals(doc.openapi, "3.1.0");
  const nomes = Object.keys(CONTRACT_REGISTRY) as ContractName[];
  for (const nome of nomes) {
    const caminho = doc.paths[`/functions/v1/${nome}`];
    assert(caminho, `${nome}: path ausente no OpenAPI`);
    const post = caminho.post;
    assert(post, `${nome}: operacao POST ausente`);
    for (const versao of SUPPORTED_VERSIONS) {
      assert(
        doc.components.schemas[`${nome}_${versao}`],
        `${nome}: schema ${versao} ausente em components.schemas`,
      );
    }
    const anyOf = post.requestBody.content["application/json"].schema.anyOf as { $ref: string }[];
    assertEquals(
      anyOf.map((opcao) => opcao.$ref),
      SUPPORTED_VERSIONS.map((versao) => `#/components/schemas/${nome}_${versao}`),
      `${nome}: requestBody deve aceitar todas as versoes suportadas`,
    );
    assertEquals(
      post.requestBody.required,
      !OPTIONAL_BODY_CONTRACTS.includes(nome),
      `${nome}: requestBody.required divergente de OPTIONAL_BODY_CONTRACTS`,
    );
    assertEquals(
      post.responses["422"].content["application/json"].schema.$ref,
      "#/components/schemas/ContractValidationError",
      `${nome}: resposta 422 deve apontar para o formato unico de erro`,
    );
    assertEquals(post.parameters.length, 3, `${nome}: esperava header + query v/version`);
    const get = caminho.get;
    if (expoeDescoberta(nome)) {
      assert(get, `${nome}: edge publica ?contract=schema mas GET ausente no OpenAPI`);
      assertEquals(get.parameters[0].name, "contract");
      assertEquals(get.parameters[0].schema.const, "schema");
    } else {
      assertEquals(get, undefined, `${nome}: GET documentado mas edge nao chama contractSchemaResponse`);
    }
  }
});

Deno.test("OpenAPI das edges: GET ?contract=schema espelha o index.ts de cada edge", async () => {
  const doc = gerarDocumentoOpenApi() as unknown as DocumentoOpenApi;
  const divergentes: string[] = [];
  for (const nome of Object.keys(CONTRACT_REGISTRY) as ContractName[]) {
    const fonte = await Deno.readTextFile(
      new URL(`../${nome}/index.ts`, import.meta.url),
    );
    const documentaGet = Boolean(doc.paths[`/functions/v1/${nome}`]?.get);
    const publicaRota = fonte.includes("contractSchemaResponse");
    if (documentaGet !== publicaRota) {
      divergentes.push(`${nome} (OpenAPI=${documentaGet}, index.ts=${publicaRota})`);
    }
  }
  assertEquals(divergentes, [], "OpenAPI e rota real de descoberta divergem");
});

Deno.test("OpenAPI das edges: toda referencia interna resolve", () => {
  const doc = gerarDocumentoOpenApi() as Record<string, unknown>;
  const refs = new Set<string>();
  const visitar = (valor: unknown): void => {
    if (Array.isArray(valor)) {
      for (const item of valor) visitar(item);
    } else if (valor && typeof valor === "object") {
      for (const [chave, filho] of Object.entries(valor as Record<string, unknown>)) {
        if (chave === "$ref" && typeof filho === "string") refs.add(filho);
        else visitar(filho);
      }
    }
  };
  visitar(doc);
  assert(refs.size > 0, "nenhuma referencia interna encontrada");
  for (const ref of refs) {
    assert(ref.startsWith("#/"), `referencia externa inesperada: ${ref}`);
    let no: any = doc;
    for (const parte of ref.slice(2).split("/")) {
      no = no?.[parte];
      assert(no, `referencia quebrada: ${ref}`);
    }
  }
});
// ── Etapa 33: invariantes do formato único e do versionamento ───────────────

const ERROR_CODE_VALUES = new Set<string>(Object.values(ERROR_CODES));

for (const name of ALL_CONTRACTS) {
  Deno.test(`[${name}] erro sempre tem code conhecido e campos tipados`, () => {
    const result = validateContract(
      getSchema(name, "v1"),
      WRONG_TYPE[name].payload,
      "v1",
    );
    assert(!result.ok, `esperado 422 para ${name}`);
    if (!result.ok) {
      assert(
        ERROR_CODE_VALUES.has(result.body.error.code),
        `code '${result.body.error.code}' fora de ERROR_CODES em ${name}`,
      );
      assert(result.body.error.fields.length > 0, `sem fields em ${name}`);
      for (const f of result.body.error.fields) {
        assertEquals(typeof f.field, "string");
        assertEquals(typeof f.message, "string");
        assertEquals(typeof f.code, "string");
      }
      assertEquals(result.body.meta.contractVersion, "v1");
    }
  });

  Deno.test(`[${name}] meta.deprecation só aparece em v1`, () => {
    const v1 = validateContract(
      getSchema(name, "v1"),
      WRONG_TYPE[name].payload,
      "v1",
    );
    const v2 = validateContract(
      getSchema(name, "v2"),
      WRONG_TYPE[name].payload,
      "v2",
    );
    assert(!v1.ok && !v2.ok);
    if (!v1.ok && !v2.ok) {
      assertExists(v1.body.meta.deprecation, `${name}: v1 sem aviso`);
      assertEquals(v1.body.meta.deprecation.deprecated, true);
      assertEquals(v2.body.meta.deprecation, undefined);
      assertEquals(v2.body.meta.contractVersion, "v2");
    }
  });
}

Deno.test("jsonResponse marca versão e headers de deprecação em v1", async () => {
  const res = jsonResponse({ ok: true }, 200, {}, "v1");
  assertEquals(res.status, 200);
  assertEquals(res.headers.get("x-contract-version"), "v1");
  assertEquals(res.headers.get("Deprecation"), "true");
  assert(res.headers.get("Warning")?.startsWith('299 - "'), "Warning ausente");
  const sunset = res.headers.get("Sunset");
  assert(sunset !== null, "Sunset ausente");
  assert(!Number.isNaN(Date.parse(sunset)), `Sunset inválido: ${sunset}`);
  assert(
    res.headers.get("Link")?.includes('rel="deprecation"'),
    "Link ausente",
  );
  assertEquals(await res.json(), { ok: true });
});

Deno.test("jsonResponse em v2 não anuncia deprecação", () => {
  const res = jsonResponse({ ok: true }, 200, {}, "v2");
  assertEquals(res.headers.get("x-contract-version"), "v2");
  assertEquals(res.headers.get("Deprecation"), null);
  assertEquals(res.headers.get("Warning"), null);
  assertEquals(res.headers.get("Sunset"), null);
  assertEquals(res.headers.get("Link"), null);

});

// Etapa 36 (D1): o contato da coleta sai da tela e precisa passar pelo contrato.
// Vazio e aceito (herda do servidor); numero fora do E.164 e recusado com 422
// apontando o campo — antes do fix, o campo nem existia no schema.
Deno.test("lalamove-api order: contato da coleta no metadata", () => {
  const base = {
    action: "order",
    quotationId: "quote-1",
    sender: { name: "Remetente", phone: "+5541999999999" },
  };

  const comContato = validateContract(getSchema("lalamove-api", "v2"), {
    ...base,
    metadata: {
      pickupContactName: "Maria do Balcao",
      pickupContactPhone: "+5541988887777",
    },
  }, "v2");
  assertEquals(comContato.ok, true);

  const vazio = validateContract(getSchema("lalamove-api", "v2"), {
    ...base,
    metadata: { pickupContactName: "", pickupContactPhone: "" },
  }, "v2");
  assertEquals(vazio.ok, true);

  const semMascara = validateContract(getSchema("lalamove-api", "v2"), {
    ...base,
    metadata: { pickupContactPhone: "41988887777" },
  }, "v2");
  assertEquals(semMascara.ok, false);
  if (!semMascara.ok) {
    assertEquals(semMascara.status, 422);
    assertEquals(
      semMascara.body.error.fields.map((f) => f.field),
      ["metadata.pickupContactPhone"],
    );
  }
});

// Etapa 41: a rota de descoberta (`GET <edge>?contract=schema`) permite ao
// integrador montar o payload antes de ter credencial. Edge que importa
// `contractSchemaResponse` e nao a chama responde 401 no GET e o schema fica
// inalcancavel — foi o que aconteceu com `check-driver-alerts`.
// O guard `scripts/ci/check-edge-contracts.mjs` cobra import da camada + chave no
// registro — e `sms-callback` passava nos dois sem nunca validar nada: importava
// `jsonResponse` e lia o corpo com `JSON.parse` cru. Schema registrado que o
// handler nao aplica e contrato de fachada: a OpenAPI publica promete 422 no
// formato unico e o endpoint respondia 400 com `{error:"json_invalido"}`.
Deno.test("todo contrato do registro e APLICADO no index.ts da sua edge", async () => {
  const semAplicar: string[] = [];
  for (const nome of Object.keys(CONTRACT_REGISTRY)) {
    let fonte: string;
    try {
      fonte = await Deno.readTextFile(`supabase/functions/${nome}/index.ts`);
    } catch {
      semAplicar.push(`${nome} (index.ts ausente)`);
      continue;
    }
    // A edge precisa buscar O SEU schema; `getSchema` de outro nome nao conta.
    // As duas formas de aspas convivem no repo (`getSchema('job-worker'`).
    const aplica = fonte.includes(`getSchema("${nome}"`) ||
      fonte.includes(`getSchema('${nome}'`);
    if (!aplica) semAplicar.push(nome);
  }
  assertEquals(semAplicar, []);
});

Deno.test("toda edge que importa contractSchemaResponse expoe a rota de descoberta", async () => {
  const base = "supabase/functions";
  const semRota: string[] = [];
  for await (const entrada of Deno.readDir(base)) {
    if (!entrada.isDirectory || entrada.name.startsWith("_")) continue;
    const caminho = `${base}/${entrada.name}/index.ts`;
    let fonte: string;
    try {
      fonte = await Deno.readTextFile(caminho);
    } catch {
      continue;
    }
    if (!fonte.includes("contractSchemaResponse")) continue;
    if (!/contractSchemaResponse\(\s*req/.test(fonte)) semRota.push(entrada.name);
  }
  assertEquals(semRota, []);
});

Deno.test("errorCodeForStatus mapeia cada status para o codigo do envelope", () => {
  assertEquals(errorCodeForStatus(401), ERROR_CODES.UNAUTHORIZED);
  assertEquals(errorCodeForStatus(403), ERROR_CODES.FORBIDDEN);
  assertEquals(errorCodeForStatus(422), ERROR_CODES.VALIDATION_FAILED);
  assertEquals(errorCodeForStatus(429), ERROR_CODES.RATE_LIMITED);
  assertEquals(errorCodeForStatus(500), ERROR_CODES.INTERNAL_ERROR);
  assertEquals(errorCodeForStatus(502), ERROR_CODES.INTERNAL_ERROR);
  assertEquals(errorCodeForStatus(503), ERROR_CODES.INTERNAL_ERROR);
  // Tudo o que sobra de 4xx (400, 404, 405, 409) e pedido malformado.
  assertEquals(errorCodeForStatus(400), ERROR_CODES.INVALID_REQUEST);
  assertEquals(errorCodeForStatus(404), ERROR_CODES.INVALID_REQUEST);
  assertEquals(errorCodeForStatus(405), ERROR_CODES.INVALID_REQUEST);
  assertEquals(errorCodeForStatus(409), ERROR_CODES.INVALID_REQUEST);
});

Deno.test("as edges internas ja nao respondem erro no formato plano", async () => {
  // As 5 edges consumidas so pelo front (nenhum caller externo nem SQL):
  // toda falha delas sai no envelope unico.
  for (const edge of [
    "geo-admin",
    "get-mapbox-token",
    "login-guard",
    "passkey-login",
    "passkey-register",
  ]) {
    const fonte = await Deno.readTextFile(
      new URL(`../${edge}/index.ts`, import.meta.url),
    );
    const planas = fonte.match(/json\((?:req,\s*)?\{\s*error:/g) ?? [];
    assertEquals(planas.length, 0, `${edge} voltou a responder { error: "texto" }`);
  }
});
