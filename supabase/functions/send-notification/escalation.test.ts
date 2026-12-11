import { assert, assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import { escalacaoAutorizada, isServiceRoleCaller } from "./escalation.ts";

function jwt(payload: Record<string, unknown>): string {
  const corpo = btoa(JSON.stringify(payload))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `header.${corpo}.assinatura`;
}

function reqCom(token?: string): Request {
  const headers: Record<string, string> = {};
  if (token !== undefined) headers.Authorization = `Bearer ${token}`;
  return new Request("https://x/functions/v1/send-notification", { headers });
}

Deno.test("isServiceRoleCaller: token de service_role entra", () => {
  assertEquals(isServiceRoleCaller(reqCom(jwt({ role: "service_role" }))), true);
});

Deno.test("isServiceRoleCaller: usuario comum autenticado nao entra", () => {
  assertEquals(isServiceRoleCaller(reqCom(jwt({ role: "authenticated" }))), false);
});

Deno.test("isServiceRoleCaller: token ilegivel e header ausente devolvem false", () => {
  assertEquals(isServiceRoleCaller(reqCom("nao-e-jwt")), false);
  assertEquals(isServiceRoleCaller(reqCom()), false);
});

Deno.test("escalacaoAutorizada: service_role pedindo escalacao passa", () => {
  assert(escalacaoAutorizada(true, reqCom(jwt({ role: "service_role" }))));
});

Deno.test("escalacaoAutorizada: usuario comum pedindo escalacao NAO passa", () => {
  assertEquals(
    escalacaoAutorizada(true, reqCom(jwt({ role: "authenticated" }))),
    false,
  );
});

Deno.test("escalacaoAutorizada: sem o pedido explicito nao ha escalacao", () => {
  const req = reqCom(jwt({ role: "service_role" }));
  assertEquals(escalacaoAutorizada(undefined, req), false);
  assertEquals(escalacaoAutorizada(false, req), false);
  assertEquals(escalacaoAutorizada("true", req), false);
});
