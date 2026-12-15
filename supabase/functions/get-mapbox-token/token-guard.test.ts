import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { checkPublicMapboxToken } from "./token-guard.ts";

Deno.test("token publicavel pk. passa", () => {
  assertEquals(checkPublicMapboxToken("pk.eyJ1IjoicHJvbW8ifQ.abc"), { ok: true });
});

Deno.test("secret ausente e recusado como missing", () => {
  assertEquals(checkPublicMapboxToken(undefined), { ok: false, reason: "missing" });
  assertEquals(checkPublicMapboxToken(null), { ok: false, reason: "missing" });
  assertEquals(checkPublicMapboxToken("   "), { ok: false, reason: "missing" });
});

Deno.test("token secreto sk. e recusado como not-public", () => {
  assertEquals(checkPublicMapboxToken("sk.eyJ1IjoicHJvbW8ifQ.abc"), {
    ok: false,
    reason: "not-public",
  });
});

Deno.test("valor sem prefixo conhecido nao passa", () => {
  assertEquals(checkPublicMapboxToken("eyJhbGciOi"), {
    ok: false,
    reason: "not-public",
  });
});
