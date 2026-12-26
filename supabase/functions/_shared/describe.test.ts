// Testes da rota de descoberta de contrato (etapa 41).
import {
  assert,
  assertEquals,
  assertStringIncludes,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  contractSchemaResponse,
  describeContract,
  zodToJsonSchema,
} from "./describe.ts";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { CONTRACT_REGISTRY, getSchema } from "./schemas.ts";
import { DEPRECATED_VERSIONS, DEFAULT_VERSION } from "./contract.ts";

Deno.test("todos os contratos registrados sao descritiveis", () => {
  for (const nome of Object.keys(CONTRACT_REGISTRY)) {
    const d = describeContract(nome);
    assert(d !== null, `contrato ${nome} sem descricao`);
    assertEquals(d!.contract, nome);
    assertEquals(d!.default, DEFAULT_VERSION);
    assertEquals(Object.keys(d!.versions).sort(), ["v1", "v2"]);
  }
});

Deno.test("contrato desconhecido devolve null", () => {
  assertEquals(describeContract("nao-existe"), null);
});

Deno.test("a versao descontinuada aparece sinalizada com sunset", () => {
  const d = describeContract("login-guard")!;
  for (const v of DEPRECATED_VERSIONS) {
    assertEquals(d.versions[v].deprecated, true);
    assert(d.versions[v].sunsetDate !== null);
  }
  assertEquals(d.versions.v2.deprecated, false);
  assertEquals(d.versions.v2.sunsetDate, null);
  assertEquals([...d.deprecated].sort(), [...DEPRECATED_VERSIONS].sort());
});

Deno.test("o JSON Schema do contrato traz os campos obrigatorios do schema real", () => {
  const d = describeContract("lalamove-webhook")!;
  const schema = d.versions.v2.jsonSchema as {
    type: string;
    properties: Record<string, { type?: string }>;
    required: string[];
  };
  assertEquals(schema.type, "object");
  assert(schema.required.includes("event"), "event deveria ser obrigatorio");
  assertStringIncludes(JSON.stringify(schema.properties), '"event"');
});

Deno.test("union discriminada vira oneOf com o discriminador", () => {
  const schema = describeContract("login-guard")!.versions.v2.jsonSchema as {
    discriminator: { propertyName: string };
    oneOf: { properties: Record<string, { const?: string }> }[];
  };
  assertEquals(schema.discriminator.propertyName, "action");
  assert(schema.oneOf.length >= 2);
  assertStringIncludes(JSON.stringify(schema.oneOf), '"const":"check"');
});

Deno.test("conversor cobre os tipos usados em schemas.ts", () => {
  assertEquals(zodToJsonSchema(getSchema("lalamove-webhook", "v2")).type, "object");
  assertEquals(zodToJsonSchema(getSchema("send-notification", "v2")).type, "object");

  // Enum, literal, array, record, nulavel e default.
  assertEquals(zodToJsonSchema(z.enum(["a", "b"])), { type: "string", enum: ["a", "b"] });
  assertEquals(zodToJsonSchema(z.literal("x")), { const: "x" });
  assertEquals(zodToJsonSchema(z.array(z.string())), { type: "array", items: { type: "string" } });
  assertEquals(zodToJsonSchema(z.record(z.unknown())), { type: "object", additionalProperties: {} });
  assertEquals(zodToJsonSchema(z.string().nullable()), { type: "string" });
  assertEquals(zodToJsonSchema(z.number().int()), { type: "number" });
  assertEquals(zodToJsonSchema(z.union([z.string(), z.null()])), { anyOf: [{ type: "string" }, { type: "null" }] });
  // Opcional nao entra em required; campo com regra expoe `rules` legivel.
  const obj = zodToJsonSchema(z.object({ a: z.string().min(1), b: z.number().optional() })) as {
    required: string[];
    properties: Record<string, { rules?: string[] }>;
  };
  assertEquals(obj.required, ["a"]);
  assertEquals(obj.properties.a.rules, ["min 1"]);
});

Deno.test("GET ?contract=schema responde 200 com versions/default/deprecated", async () => {
  const req = new Request("https://x.supabase.co/functions/v1/login-guard?contract=schema");
  const res = contractSchemaResponse(req, "login-guard")!;
  assert(res !== null);
  assertEquals(res.status, 200);
  assertStringIncludes(res.headers.get("content-type") ?? "", "application/json");
  const body = await res.json();
  assertEquals(Object.keys(body.versions).sort(), ["v1", "v2"]);
  assertEquals(body.default, DEFAULT_VERSION);
  assert(Array.isArray(body.deprecated));
  assertStringIncludes(JSON.stringify(body), '"jsonSchema"');
});

Deno.test("edge sem contrato registrado responde 404 UNKNOWN_CONTRACT", async () => {
  // `eventos-inbox` fica fora do registro de proposito: o contrato do corpo e do
  // ecossistema da malha (contratos/eventos/*), nao desta camada.
  const req = new Request("https://x.supabase.co/functions/v1/eventos-inbox?contract=schema");
  const res = contractSchemaResponse(req, "eventos-inbox")!;
  assertEquals(res.status, 404);
  const body = await res.json();
  assertEquals(body.error.code, "UNKNOWN_CONTRACT");
});

Deno.test("fora da rota de descoberta devolve null (fluxo normal segue)", () => {
  assertEquals(contractSchemaResponse(new Request("https://x/functions/v1/login-guard"), "login-guard"), null);
  assertEquals(
    contractSchemaResponse(new Request("https://x/functions/v1/login-guard", { method: "POST" }), "login-guard"),
    null,
  );
  assertEquals(
    contractSchemaResponse(new Request("https://x/functions/v1/login-guard?contract=outro"), "login-guard"),
    null,
  );
});
