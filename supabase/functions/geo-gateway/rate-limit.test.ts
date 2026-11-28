import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { uidFromJwt, userAllowed } from "./rate-limit.ts";

/** Gera um Bearer só com payload decodificável — verify_jwt já validou a assinatura antes. */
function bearer(payload: Record<string, unknown>): string {
  const b64 = (o: unknown) =>
    btoa(JSON.stringify(o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `Bearer ${b64({ alg: "HS256" })}.${b64(payload)}.sig`;
}

function req(authorization?: string): Request {
  const headers: Record<string, string> = {};
  if (authorization) headers.authorization = authorization;
  return new Request("https://x/functions/v1/geo-gateway", { method: "POST", headers });
}

Deno.test("service_role nao tem sub: vira null (sem balde por usuario)", () => {
  assertEquals(uidFromJwt(req(bearer({ role: "service_role" }))), null);
});

Deno.test("usuario comum usa o sub; sem sub cai em anon", () => {
  assertEquals(uidFromJwt(req(bearer({ sub: "u-1", role: "authenticated" }))), "u-1");
  assertEquals(uidFromJwt(req(bearer({ role: "authenticated" }))), "anon");
  assertEquals(uidFromJwt(req()), "anon");
});

Deno.test("chamada interna nao consume o balde mesmo passando de 20 rotas", () => {
  for (let i = 0; i < 50; i++) {
    assertEquals(userAllowed(null, "route"), true, `chamada interna ${i + 1} barrada`);
  }
});

Deno.test("a mesma chamada interna nao bloqueia o usuario real no mesmo minuto", () => {
  const uid = "u-balde-isolado";
  for (let i = 0; i < 50; i++) userAllowed(null, "route");
  assertEquals(userAllowed(uid, "route"), true);
});

Deno.test("balde por usuario continua barrando na 21a rota do minuto", () => {
  const uid = "u-limite-20";
  for (let i = 0; i < 20; i++) assertEquals(userAllowed(uid, "route"), true);
  assertEquals(userAllowed(uid, "route"), false);
});
