import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { erroTransitorio, repetirSeTransitorio } from "./dbError.ts";

Deno.test("rede, conexao, deadlock, timeout e PostgREST sem banco valem nova tentativa", () => {
  for (const code of ["", undefined, "ECONNRESET", "EPIPE", "08006", "40001", "40P01", "53300", "55P03", "57014", "PGRST000", "PGRST002"]) {
    assertEquals(erroTransitorio({ code }), true, String(code));
  }
});

Deno.test("erro de dado, permissao ou schema nao e repetido", () => {
  for (const code of ["22P02", "23505", "42501", "42703", "P0001", "PGRST116", "PGRST204"]) {
    assertEquals(erroTransitorio({ code }), false, code);
  }
  assertEquals(erroTransitorio(null), false);
});

Deno.test("repetirSeTransitorio para no primeiro sucesso e desiste na terceira", async () => {
  let chamadas = 0;
  const ok = await repetirSeTransitorio(() => Promise.resolve({ error: ++chamadas < 2 ? { code: "" } : null }), 0);
  assertEquals([chamadas, ok.error], [2, null]);

  chamadas = 0;
  await repetirSeTransitorio(() => { chamadas++; return Promise.resolve({ error: { code: "" } }); }, 0);
  assertEquals(chamadas, 3);

  chamadas = 0;
  await repetirSeTransitorio(() => { chamadas++; return Promise.resolve({ error: { code: "22P02" } }); }, 0);
  assertEquals(chamadas, 1);
});
