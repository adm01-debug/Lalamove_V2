import { assert, assertEquals, assertMatch } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { completarTelefones, ocultarTelefones, TELEFONE_RESTRITO } from "./telefoneRestrito.ts";

const GUARDADAS = [
  { stop_index: 0, stop_id: "s0", contact_phone: "+5541900000021" },
  { stop_index: 1, stop_id: null, contact_phone: "+5541900000022" },
  { stop_index: 2, stop_id: null, contact_phone: null },
];

Deno.test("mascara intocada volta a ser o numero guardado; numero digitado fica", async () => {
  const r = await completarTelefones([
    { stopIndex: 5, stopId: "s0", address: "Rua A", phone: TELEFONE_RESTRITO },
    { stopIndex: 1, stopId: null, address: "Rua B", phone: TELEFONE_RESTRITO },
    { stopIndex: 2, stopId: null, address: "Rua C", phone: "+5541911112222" },
  ], () => Promise.resolve(GUARDADAS));
  assertEquals(r?.map((p) => p.phone), ["+5541900000021", "+5541900000022", "+5541911112222"]);
  assertEquals(r?.[0].address, "Rua A");
});

Deno.test("sem numero guardado nao manda a mascara a Lalamove", async () => {
  assertEquals(await completarTelefones([{ stopIndex: 2, phone: TELEFONE_RESTRITO }], () => Promise.resolve(GUARDADAS)), null);
  assertEquals(await completarTelefones([{ stopIndex: 9, phone: TELEFONE_RESTRITO }], () => Promise.resolve([])), null);
});

Deno.test("sem mascara nao consulta o banco", async () => {
  const paradas = [{ stopIndex: 0, phone: "+5541900000021" }];
  assertEquals(await completarTelefones(paradas, () => Promise.reject(new Error("nao devia consultar"))), paradas);
});

Deno.test("resposta perde o telefone em qualquer nivel e mantem o resto", () => {
  const original = {
    data: { orderId: "1", stops: [{ address: "Rua A", phone: "+5541900000021", name: "Coleta" }], driver: { phone: "", plateNumber: "AAA0A00" } },
    saved: true,
  };
  assertEquals(ocultarTelefones(original), {
    data: { orderId: "1", stops: [{ address: "Rua A", phone: TELEFONE_RESTRITO, name: "Coleta" }], driver: { phone: "", plateNumber: "AAA0A00" } },
    saved: true,
  });
  assertEquals(original.data.stops[0].phone, "+5541900000021");
  assertEquals(ocultarTelefones(null), null);
});

Deno.test("a mascara e a mesma da tela", async () => {
  const tela = await Deno.readTextFile(new URL("../../../src/lib/telefoneRestrito.ts", import.meta.url));
  assert(tela.includes(`'${TELEFONE_RESTRITO}'`));
});

Deno.test("o index oculta na saida e completa na edicao", async () => {
  const fonte = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  assertMatch(fonte, /ACOES_COM_TELEFONE\.has\(action\) && !chamadorServico/);
  assertMatch(fonte, /case 'edit-order':[\s\S]{0,900}completarTelefones\(/);
});
