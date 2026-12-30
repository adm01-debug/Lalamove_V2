// deno-lint-ignore no-unused-vars -- so para ver o aviso do ESLint
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { completarTelefones, mascararTelefones, ocultarTelefones, reporTelefones, TELEFONE_RESTRITO } from "./telefoneRestrito.ts";

const GUARDADAS = [
  { stop_index: 0, stop_id: "s0", contact_phone: "+5541900000021", remarks: "Ligar (62) 98888-7777 ou 62.98888.6666" },
  { stop_index: 1, stop_id: null, contact_phone: "+5541900000022", remarks: null },
  { stop_index: 2, stop_id: null, contact_phone: null, remarks: null },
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

Deno.test("observacao: a mascara volta a ser o numero guardado, com o resto como a pessoa editou", async () => {
  const guardado = GUARDADAS[0].remarks as string;
  const visto = mascararTelefones(guardado);
  assertEquals(visto, `Ligar ${TELEFONE_RESTRITO} ou ${TELEFONE_RESTRITO}`);
  assertEquals(reporTelefones(visto, guardado), guardado);
  assertEquals(reporTelefones(`Portao 2. Ligar ${TELEFONE_RESTRITO}`, guardado), "Portao 2. Ligar (62) 98888-7777");
  const r = await completarTelefones([{ stopId: "s0", phone: "+5541911112222", remarks: `${visto}, bloco B` }], () => Promise.resolve(GUARDADAS));
  assertEquals(r, [{ stopId: "s0", phone: "+5541911112222", remarks: `${guardado}, bloco B` }]);
  // Mais mascaras que numeros: recusa em vez de mandar a mascara.
  assertEquals(await completarTelefones([{ stopIndex: 1, remarks: TELEFONE_RESTRITO }], () => Promise.resolve(GUARDADAS)), null);
});

Deno.test("so telefone e mascarado no texto", () => {
  const texto = "Pedido 12345678, sala 101, 0800 123 4567, CEP 80000-000";
  assertEquals(mascararTelefones(texto), texto);
  assertEquals(ocultarTelefones({ stops: [{ remarks: "Zap 5562988887777" }] }), { stops: [{ remarks: `Zap ${TELEFONE_RESTRITO}` }] });
  assertEquals(mascararTelefones("Ligar 98888-7777, 988887777 ou 3222-1111"), `Ligar ${TELEFONE_RESTRITO}, ${TELEFONE_RESTRITO} ou ${TELEFONE_RESTRITO}`);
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

Deno.test("campo de telefone em lista e em objeto tambem sai oculto; vazio e booleano ficam", () => {
  assertEquals(
    ocultarTelefones({ telefones: ["11900000000", 11900000000], phone: { number: "11900000000", ok: true, x: null }, whatsapp: "" }),
    { telefones: [TELEFONE_RESTRITO, TELEFONE_RESTRITO], phone: { number: TELEFONE_RESTRITO, ok: true, x: null }, whatsapp: "" },
  );
});

Deno.test("numero de pedido e coordenada nao sao telefone", () => {
  const v = { orderId: "344300000012", coordinates: { lat: "-23.55051991", lng: -46.63330941 }, total: "48.90" };
  assertEquals(ocultarTelefones(v), v);
});

Deno.test("formas de escrever o numero", () => {
  for (const t of ["011987654321", "9 8765-4321", "3456 7891", "41 98765\u20134321", "(41) 9 8765 \u2014 4321", "+55 (41) 98765-4321", "041 3222-1111"]) {
    assertEquals(mascararTelefones(t), TELEFONE_RESTRITO, t);
  }
  for (const t of ["2024-2025", "2024 2025", "20261229", "2026-12-29 14:30"]) assertEquals(mascararTelefones(t), t);
});
