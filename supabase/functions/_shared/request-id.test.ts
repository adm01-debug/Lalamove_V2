import { assertEquals, assertMatch } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  acceptRequestId,
  headersComRequestId,
  requestIdDoJob,
  requestIdFrom,
} from "./request-id.ts";

const UUID = "11111111-2222-4333-8444-555555555555";

Deno.test("acceptRequestId aceita UUID e recusa qualquer outra coisa", () => {
  assertEquals(acceptRequestId(UUID), UUID);
  assertEquals(acceptRequestId("  " + UUID + " "), UUID);
  assertEquals(acceptRequestId("nao-e-uuid"), undefined);
  assertEquals(acceptRequestId("x\r\nInjected: 1"), undefined);
  assertEquals(acceptRequestId(null), undefined);
});

Deno.test("requestIdFrom reaproveita header valido", () => {
  const req = new Request("http://localhost", { headers: { "x-request-id": UUID } });
  assertEquals(requestIdFrom(req), UUID);
});

Deno.test("requestIdFrom gera UUID quando nao ha header valido", () => {
  const semHeader = new Request("http://localhost");
  assertMatch(requestIdFrom(semHeader), /^[0-9a-f-]{36}$/i);
  const invalido = new Request("http://localhost", { headers: { "x-request-id": "abc" } });
  assertMatch(requestIdFrom(invalido), /^[0-9a-f-]{36}$/i);
});

Deno.test("requestIdDoJob usa metadata.request_id e cai para job:<id>", () => {
  assertEquals(requestIdDoJob({ request_id: UUID }, "j1"), UUID);
  assertEquals(requestIdDoJob({ request_id: "sujo" }, "j1"), "job:j1");
  assertEquals(requestIdDoJob(null, "j1"), "job:j1");
  assertEquals(requestIdDoJob({}, UUID), UUID);
  assertEquals(requestIdDoJob({}, "j1"), "job:j1");
});

Deno.test("headersComRequestId so monta cabecalho quando ha id", () => {
  assertEquals(headersComRequestId(UUID), { "x-request-id": UUID });
  assertEquals(headersComRequestId(undefined), {});
});
