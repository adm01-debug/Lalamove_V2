/**
 * Item 805/809 (D-2.1-E14) - controle preventivo de taxa.
 *
 * Antes: a cota lida da Lalamove era gravada em `lalamove_rate_limits` e
 * ninguem usava. Estourar a cota so era descoberto com 429, no meio de um
 * pico de pedidos - exatamente quando o pedido do cliente importa.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { calcularEsperaDeCota } from "./cotaPreventiva.ts";

const AGORA = Date.parse("2026-01-05T12:00:00.000Z");
const daqui = (ms: number) => new Date(AGORA + ms).toISOString();

Deno.test("cota confortavel: chama na hora", () => {
  assertEquals(
    calcularEsperaDeCota({ limit_remaining: 500, limit_reset_at: daqui(1000) }, AGORA),
    0,
  );
});

Deno.test("cota baixa: espera o reset informado", () => {
  assertEquals(
    calcularEsperaDeCota({ limit_remaining: 2, limit_reset_at: daqui(1500) }, AGORA),
    1500,
  );
  assertEquals(
    calcularEsperaDeCota({ limit_remaining: 1, limit_reset_at: daqui(300) }, AGORA),
    300,
  );
});

Deno.test("espera acima do teto nao prende a requisicao", () => {
  assertEquals(
    calcularEsperaDeCota({ limit_remaining: 0, limit_reset_at: daqui(60_000) }, AGORA),
    0,
  );
});

Deno.test("reset no passado ou ilegivel: chama e confia no retry", () => {
  assertEquals(
    calcularEsperaDeCota({ limit_remaining: 0, limit_reset_at: daqui(-5_000) }, AGORA),
    0,
  );
  assertEquals(
    calcularEsperaDeCota({ limit_remaining: 0, limit_reset_at: "amanha" }, AGORA),
    0,
  );
});

Deno.test("sem leitura de cota: comportamento antigo", () => {
  assertEquals(calcularEsperaDeCota(null, AGORA), 0);
  assertEquals(calcularEsperaDeCota({ limit_remaining: null, limit_reset_at: null }, AGORA), 0);
  assertEquals(calcularEsperaDeCota({ limit_remaining: 0, limit_reset_at: null }, AGORA), 0);
});
