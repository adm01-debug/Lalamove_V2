// Etapa 221: o teto por motorista precisa filtrar no banco pelo telefone.
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  DRIVER_RATE_LIMIT,
  isRateLimited,
  rateLimitRecipientFilter,
} from "../router.ts";

Deno.test("filtro cobre o E.164 indexado e o formato antigo por sufixo", () => {
  const filtro = rateLimitRecipientFilter("+5541999998888", "5541999998888");
  assertEquals(
    filtro,
    "recipient.eq.+5541999998888,recipient.like.%41999998888",
  );
});

Deno.test("sem telefone normalizavel o filtro e so o sufixo", () => {
  assertEquals(
    rateLimitRecipientFilter(null, "41999998888"),
    "recipient.like.%41999998888",
  );
});

Deno.test("sete envios na janela bloqueiam o motorista", () => {
  const agora = new Date("2026-12-03T12:00:00Z");
  const recentSends = Array.from(
    { length: DRIVER_RATE_LIMIT.maxMessages + 1 },
    (_, i) => new Date(agora.getTime() - i * 60_000),
  );
  assertEquals(isRateLimited({ recentSends, now: agora, event: "DRIVER_STOPPED" }), true);
});

Deno.test("envios fora da janela de 10 min nao contam", () => {
  const agora = new Date("2026-12-03T12:00:00Z");
  const recentSends = Array.from(
    { length: DRIVER_RATE_LIMIT.maxMessages + 1 },
    (_, i) => new Date(agora.getTime() - (i + 20) * 60_000),
  );
  assertEquals(isRateLimited({ recentSends, now: agora, event: "DRIVER_STOPPED" }), false);
});
