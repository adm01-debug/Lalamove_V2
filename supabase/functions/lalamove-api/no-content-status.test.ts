// Regressão de A-014: `cancel` (DELETE /v3/orders/{id}) e `change-driver`
// (DELETE /v3/orders/{id}/drivers/{id}) devolvem 204 da Lalamove. 204 é "null body
// status" no WHATWG e `new Response(corpo, {status: 204})` LANÇA TypeError — o throw caía
// no catch do handler e respondia 500 depois de o cancelamento já ter sido efetivado.
// Estes testes fixam a normalização: corpo JSON preservado, status do cliente 200,
// status do provedor visível em upstreamStatus.

import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { respostaDoProvedor } from "./resposta-provedor.ts";

Deno.test("o defeito original é real: Response com corpo e status 204 lança", () => {
  let tipo: string | null = null;
  try {
    new Response(JSON.stringify({ data: { success: true } }), { status: 204 });
  } catch (erro) {
    tipo = erro instanceof Error ? erro.name : "desconhecido";
  }
  assertEquals(tipo, "TypeError");
});

Deno.test("cancel (204) responde 200 com o corpo de sucesso", async () => {
  const r = respostaDoProvedor({ data: { success: true }, status: 204 }, {});
  assertEquals(r.status, 200);
  const corpo = await r.json();
  assertEquals(corpo.data.success, true);
});

Deno.test("cancel (204) expõe o status do provedor em upstreamStatus", async () => {
  const r = respostaDoProvedor({ data: { success: true }, status: 204 }, {});
  const corpo = await r.json();
  assertEquals(corpo.upstreamStatus, 204);
});

Deno.test("change-driver (204) também é normalizado", async () => {
  const r = respostaDoProvedor({ data: { success: true }, status: 204 }, {});
  assertEquals(r.status, 200);
});

Deno.test("205 também é null body status e é normalizado", async () => {
  const r = respostaDoProvedor({ data: { ok: true }, status: 205 }, {});
  assertEquals(r.status, 200);
});

Deno.test("200 passa intacto, sem upstreamStatus", async () => {
  const r = respostaDoProvedor({ data: { id: "1" }, status: 200 }, {});
  assertEquals(r.status, 200);
  const corpo = await r.json();
  assertEquals(corpo.upstreamStatus, undefined);
});

Deno.test("erro do provedor (400) passa intacto", async () => {
  const r = respostaDoProvedor({ data: { error: "invalid" }, status: 400 }, {});
  assertEquals(r.status, 400);
  const corpo = await r.json();
  assertEquals(corpo.data.error, "invalid");
});

Deno.test("sem status assume 200", async () => {
  const r = respostaDoProvedor({ data: {} }, {});
  assertEquals(r.status, 200);
});