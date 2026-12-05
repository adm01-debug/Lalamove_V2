// Etapa 096: o nivel de MFA gravado na trilha nunca pode ser inventado pelo
// chamador — so `aal2` explicito no JWT vale como segundo fator.
import { assertEquals } from "jsr:@std/assert@1";
import { aalFromClaim } from "./aal.ts";

Deno.test("aal2 no JWT e registrado como aal2", () => {
  assertEquals(aalFromClaim("aal2"), "aal2");
});

Deno.test("JWT sem aal, aal1 ou valor estranho nunca vira aal2", () => {
  assertEquals(aalFromClaim(undefined), "aal1");
  assertEquals(aalFromClaim(""), "aal1");
  assertEquals(aalFromClaim("aal1"), "aal1");
  assertEquals(aalFromClaim("aal3"), "aal1");
});