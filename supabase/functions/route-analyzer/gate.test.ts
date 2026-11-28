import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  AI_REQUESTS_PER_MINUTE,
  getCaller,
  requireManagerOrServiceRole,
  resetBuckets,
} from "./gate.ts";

const NOW = Date.parse("2026-11-28T12:00:00Z");

function req(token?: string): Request {
  const headers: Record<string, string> = {};
  if (token) headers.authorization = `Bearer ${token}`;
  return new Request("https://x/route-analyzer", { method: "POST", headers });
}

function jwt(payload: Record<string, unknown>): string {
  const b64 = (o: unknown) =>
    btoa(JSON.stringify(o)).replace(/\+/g, "-").replace(/\//g, "_").replace(
      /=+$/,
      "",
    );
  return `${b64({ alg: "HS256", typ: "JWT" })}.${b64(payload)}.sig`;
}

type Row = {
  role: string;
  is_active: boolean | null;
  expires_at: string | null;
};
function fakeDb(rows: Row[] | null, error: unknown = null) {
  return {
    from: () => ({
      select: () => ({
        eq: () => ({
          // Replica o `.in("role", ["admin","manager"])` do PostgREST: sem o filtro o
          // teste passaria mesmo que a edge aceitasse `viewer`.
          in: (_col: string, vals: string[]) =>
            Promise.resolve({
              data: rows === null
                ? null
                : rows.filter((r) => vals.includes(r.role)),
              error,
            }),
        }),
      }),
    }),
  };
}

Deno.test("getCaller reconhece service_role e o sub do usuario", () => {
  assertEquals(getCaller(req(jwt({ role: "service_role" }))), {
    uid: null,
    isServiceRole: true,
  });
  assertEquals(getCaller(req(jwt({ sub: "u1", role: "authenticated" }))), {
    uid: "u1",
    isServiceRole: false,
  });
  assertEquals(getCaller(req()), { uid: null, isServiceRole: false });
  assertEquals(getCaller(req("lixo")), { uid: null, isServiceRole: false });
});

Deno.test("service_role passa sem consultar user_roles", async () => {
  resetBuckets();
  const db = fakeDb(null, new Error("nao deveria consultar"));
  assertEquals(
    await requireManagerOrServiceRole(
      req(jwt({ role: "service_role" })),
      db,
      NOW,
    ),
    { ok: true },
  );
});

Deno.test("sem JWT e 401", async () => {
  resetBuckets();
  const r = await requireManagerOrServiceRole(req(), fakeDb([]), NOW);
  assertEquals(r, { ok: false, status: 401, error: "Unauthorized" });
});

Deno.test("viewer recebe 403 (nao gasta IA)", async () => {
  resetBuckets();
  const db = fakeDb([{ role: "viewer", is_active: true, expires_at: null }]);
  const r = await requireManagerOrServiceRole(
    req(jwt({ sub: "v1", role: "authenticated" })),
    db,
    NOW,
  );
  assertEquals(r, {
    ok: false,
    status: 403,
    error: "Forbidden: requires admin or manager role",
  });
});

Deno.test("manager e admin ativos passam", async () => {
  for (const role of ["manager", "admin"]) {
    resetBuckets();
    const db = fakeDb([{ role, is_active: true, expires_at: null }]);
    assertEquals(
      await requireManagerOrServiceRole(
        req(jwt({ sub: `u-${role}` })),
        db,
        NOW,
      ),
      { ok: true },
    );
  }
});

Deno.test("role expirada ou inativa nao passa", async () => {
  resetBuckets();
  const expirada = fakeDb([{
    role: "admin",
    is_active: true,
    expires_at: "2026-11-27T00:00:00Z",
  }]);
  assertEquals(
    await requireManagerOrServiceRole(req(jwt({ sub: "e1" })), expirada, NOW),
    {
      ok: false,
      status: 403,
      error: "Forbidden: requires admin or manager role",
    },
  );
  resetBuckets();
  const inativa = fakeDb([{
    role: "admin",
    is_active: false,
    expires_at: null,
  }]);
  assertEquals(
    await requireManagerOrServiceRole(req(jwt({ sub: "i1" })), inativa, NOW),
    {
      ok: false,
      status: 403,
      error: "Forbidden: requires admin or manager role",
    },
  );
});

Deno.test("role ativa mas expirada no futuro passa", async () => {
  resetBuckets();
  const db = fakeDb([{
    role: "admin",
    is_active: true,
    expires_at: "2027-01-01T00:00:00Z",
  }]);
  assertEquals(
    await requireManagerOrServiceRole(req(jwt({ sub: "f1" })), db, NOW),
    { ok: true },
  );
});

Deno.test("falha ao ler user_roles e 500 (nao libera por padrao)", async () => {
  resetBuckets();
  const db = fakeDb(null, { message: "boom" });
  assertEquals(
    await requireManagerOrServiceRole(req(jwt({ sub: "x1" })), db, NOW),
    {
      ok: false,
      status: 500,
      error: "Internal server error",
    },
  );
});

Deno.test(`limite de ${AI_REQUESTS_PER_MINUTE}/min por usuario, renovando a cada minuto`, async () => {
  resetBuckets();
  const db = fakeDb([{ role: "admin", is_active: true, expires_at: null }]);
  const r = req(jwt({ sub: "limite" }));
  for (let i = 0; i < AI_REQUESTS_PER_MINUTE; i++) {
    assertEquals(await requireManagerOrServiceRole(r, db, NOW), { ok: true });
  }
  const bloqueado = await requireManagerOrServiceRole(r, db, NOW + 30_000);
  assertEquals(bloqueado, {
    ok: false,
    status: 429,
    error: "Rate limit exceeded. Please try again in a moment.",
  });
  // 403/500 estouram o bucket antes da checagem de papel? Nao: o bucket conta a
  // tentativa, mas outro usuario no mesmo minuto nao e afetado.
  resetBuckets();
  const outro = req(jwt({ sub: "outro" }));
  assertEquals(await requireManagerOrServiceRole(outro, db, NOW + 30_000), {
    ok: true,
  });
  // Minuto seguinte zera.
  assertEquals(await requireManagerOrServiceRole(r, db, NOW + 60_000), {
    ok: true,
  });
});
