import { assert, assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import { callerId } from "./callerId.ts";

function req(auth?: string): Request {
  return new Request("https://x/functions/v1/send-manual-message", {
    method: "POST",
    headers: auth ? { Authorization: auth } : {},
  });
}

function jwt(payload: Record<string, unknown>): string {
  const b64 = (o: unknown) =>
    btoa(JSON.stringify(o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${b64({ alg: "HS256" })}.${b64(payload)}.assinatura`;
}

Deno.test("callerId: sem cabecalho vira service_role (chamada interna)", () => {
  assertEquals(callerId(req()), "service_role");
});

Deno.test("callerId: usa o sub do JWT", () => {
  const id = "11111111-2222-3333-4444-555555555555";
  assertEquals(callerId(req(`Bearer ${jwt({ sub: id })}`)), id);
});

Deno.test("callerId: JWT sem sub nao inventa operador", () => {
  assertEquals(callerId(req(`Bearer ${jwt({ role: "operator" })}`)), "service_role");
});

Deno.test("callerId: token presente e ilegivel nao vira service_role", () => {
  // Mascarar chamador real como service_role apagaria a autoria no ledger.
  assert(callerId(req("Bearer abc.def.ghi")) === "desconhecido");
});

Deno.test("callerId: esquema Bearer e opcional e a caixa nao importa", () => {
  const id = "99999999-8888-7777-6666-555555555555";
  assertEquals(callerId(req(`bearer ${jwt({ sub: id })}`)), id);
});
