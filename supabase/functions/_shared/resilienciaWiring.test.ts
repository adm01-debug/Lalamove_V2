import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

// Item 191: o modulo de resiliencia so protege de verdade se as edges o usam.
Deno.test("lalamove-api: usa disjuntor e kill-switch antes de chamar o provedor", async () => {
  const src = await Deno.readTextFile(
    new URL("../lalamove-api/index.ts", import.meta.url),
  );
  const inicio = src.indexOf("async function lalamoveRequest(");
  const corpo = src.slice(inicio, inicio + 1600);
  const posFlag = corpo.indexOf("!(await lalamoveAtiva())");
  const posCircuito = corpo.indexOf("circuitoLalamove.decisao()");
  const posStarted = corpo.indexOf("const startedAt = Date.now()");
  assertEquals(posFlag > 0 && posCircuito > 0, true);
  assertEquals(posFlag < posStarted && posCircuito < posStarted, true);
  assertEquals(src.includes("circuitoLalamove.registrarFalha("), true);
  assertEquals(src.includes("circuitoLalamove.registrarSucesso()"), true);
});

Deno.test("send-notification: kill-switch do Zapp desliga o canal antes de montar", async () => {
  const src = await Deno.readTextFile(
    new URL("../send-notification/index.ts", import.meta.url),
  );
  assertEquals(src.includes("FLAGS_INTEGRACAO.zapp"), true);
  assertEquals(
    src.includes("(await zappIntegracaoAtiva()) ? zappChannelFromEnv() : null"),
    true,
  );
});
