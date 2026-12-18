/**
 * Item 557 (AI-2.2) - cotacao persistida.
 *
 * Antes: a cotacao so existia na resposta HTTP. Fechar a tela perdia o preco e
 * a validade; nada em `lalamove_quotations` guardava o que foi cotado.
 */
import { assertEquals, assert } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { descreverCotacao, quotationExpiration, QUOTATION_TTL_MS } from "./cotacaoPersistida.ts";

const AGORA = Date.parse("2026-01-05T12:00:00.000Z");

Deno.test("557: cotacao completa vira linha com preco, validade e stops", () => {
  const linha = descreverCotacao(
    {
      data: {
        quotationId: "q-123",
        serviceType: "MOTORCYCLE",
        expiresAt: "2026-01-05T12:05:00.000Z",
        priceBreakdown: { total: "42.30", currency: "BRL" },
        stops: [{ stopId: "s1" }, { stopId: "s2" }],
        distance: { value: "8200", unit: "m" },
      },
    },
    { serviceType: "MOTORCYCLE", stops: [] },
    "user-1",
    AGORA,
  );
  assert(linha !== null);
  assertEquals(linha!.quotation_id, "q-123");
  assertEquals(linha!.total_fee, 42.3);
  assertEquals(linha!.currency, "BRL");
  assertEquals(linha!.expires_at, "2026-01-05T12:05:00.000Z");
  assertEquals(linha!.stops.length, 2);
  assertEquals(linha!.created_by, "user-1");
  assertEquals(linha!.distance, { value: "8200", unit: "m" });
});

Deno.test("557: sem quotationId nao grava linha orfa", () => {
  assertEquals(descreverCotacao({ data: { serviceType: "CAR" } }, {}, null, AGORA), null);
});

Deno.test("557: expiresAt ausente cai no TTL de 5 min", () => {
  assertEquals(quotationExpiration(undefined, AGORA), new Date(AGORA + QUOTATION_TTL_MS).toISOString());
});

Deno.test("557: expiresAt ilegivel nao vira linha sem validade", () => {
  assertEquals(quotationExpiration("amanha de manha", AGORA), new Date(AGORA + QUOTATION_TTL_MS).toISOString());
});

Deno.test("557: preco ilegivel nao vira NaN na coluna numeric", () => {
  const linha = descreverCotacao(
    { data: { quotationId: "q-9", priceBreakdown: { total: "sob consulta" } } },
    { serviceType: "CAR" },
    null,
    AGORA,
  );
  assert(linha !== null);
  assertEquals(linha!.total_fee, null);
});

Deno.test("557: resposta sem envelope data tambem e lida", () => {
  const linha = descreverCotacao(
    { quotationId: "q-plano", serviceType: "VAN", expiresAt: "2026-01-05T12:03:00.000Z" },
    {},
    null,
    AGORA,
  );
  assert(linha !== null);
  assertEquals(linha!.quotation_id, "q-plano");
  assertEquals(linha!.total_fee, null);
  assertEquals(linha!.currency, "BRL");
});