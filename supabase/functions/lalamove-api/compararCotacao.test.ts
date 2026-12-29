import { assertEquals } from "jsr:@std/assert@1";
import { compararCotacoes, paraNumero } from "./compararCotacao.ts";

Deno.test("paraNumero aceita number, pt-BR e en-US", () => {
  assertEquals(paraNumero(12.5), 12.5);
  assertEquals(paraNumero("R$ 1.234,56"), 1234.56);
  assertEquals(paraNumero("1234.56"), 1234.56);
  assertEquals(paraNumero(""), null);
  assertEquals(paraNumero(null), null);
  assertEquals(paraNumero("abc"), null);
});

Deno.test("compararCotacoes mede quanto a v3 cobra acima da UAPI", () => {
  const r = compararCotacoes(
    { total: "150.00", currency: "BRL", quotationId: "q1" },
    { ret: 0, data: { total: "120.00", currency: "BRL" } },
  );
  assertEquals(r.v3.total, 150);
  assertEquals(r.uapi.total, 120);
  assertEquals(r.diferenca, 30);
  assertEquals(r.diferencaPercentual, 25);
  assertEquals(r.v3MaisCara, true);
  assertEquals(r.uapi.disponivel, true);
});

Deno.test("compararCotacoes le data.price.total quando a conta responde assim", () => {
  const r = compararCotacoes(
    { total: 100 },
    { ret: 0, data: { price: { total: "100.00", currency: "BRL" } } },
  );
  assertEquals(r.diferenca, 0);
  assertEquals(r.v3MaisCara, false);
  assertEquals(r.uapi.currency, "BRL");
});

Deno.test("compararCotacoes sobrevive a UAPI sem resposta", () => {
  const r = compararCotacoes({ total: 99 }, { ret: 1, msg: "sessao expirada" });
  assertEquals(r.v3.total, 99);
  assertEquals(r.uapi.total, null);
  assertEquals(r.uapi.disponivel, false);
  assertEquals(r.diferenca, null);
  assertEquals(r.v3MaisCara, false);
  assertEquals(r.uapi.motivo, "sessao expirada");
});

Deno.test("compararCotacoes nao divide por zero", () => {
  const r = compararCotacoes({ total: 10 }, { ret: 0, data: { total: 0 } });
  assertEquals(r.diferencaPercentual, null);
  assertEquals(r.v3MaisCara, true);
});