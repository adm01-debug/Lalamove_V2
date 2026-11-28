import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { authorizeCaller } from "./authorize.ts";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

const ok = (id: string, email?: string | null) => ({
  data: { user: { id, email } },
  error: null,
});

Deno.test("usuario do JWT igual ao do corpo passa", () => {
  assertEquals(authorizeCaller(A, "a@empresa.com", ok(A, "a@empresa.com")), {
    ok: true,
    userId: A,
    email: "a@empresa.com",
  });
});

Deno.test("userId de outra pessoa e 403 (nao grava device/auditoria no nome de B)", () => {
  const r = authorizeCaller(B, "a@empresa.com", ok(A, "a@empresa.com"));
  assertEquals(r.ok, false);
  assertEquals(r.ok === false && r.status, 403);
  assertEquals(r.ok === false && r.error.includes("userId"), true);
});

Deno.test("e-mail diferente do JWT e 403 (nao manda alerta para terceiro)", () => {
  const r = authorizeCaller(A, "vitima@empresa.com", ok(A, "a@empresa.com"));
  assertEquals(r.ok, false);
  assertEquals(r.ok === false && r.status, 403);
  assertEquals(r.ok === false && r.error.includes("userEmail"), true);
});

Deno.test("comparacao de e-mail ignora maiusculas", () => {
  assertEquals(
    authorizeCaller(A, "A@Empresa.com", ok(A, "a@empresa.com")).ok,
    true,
  );
});

Deno.test("sem JWT valido e 401 e nada e gravado", () => {
  assertEquals(
    authorizeCaller(A, "a@empresa.com", { data: { user: null }, error: null }),
    {
      ok: false,
      status: 401,
      error: "Unauthorized",
    },
  );
  assertEquals(
    authorizeCaller(A, "a@empresa.com", {
      data: null,
      error: { message: "boom" },
    }),
    {
      ok: false,
      status: 500,
      error: "Internal server error",
    },
  );
});

Deno.test("usuario sem e-mail no JWT usa o do corpo (fluxo de service_role/telefone)", () => {
  assertEquals(authorizeCaller(A, "a@empresa.com", ok(A, null)), {
    ok: true,
    userId: A,
    email: null,
  });
});
