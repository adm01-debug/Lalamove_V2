// AI-0.4: as fixtures nao sao capturas de rede (nao ha credencial de sandbox
// neste projeto) — sao o contrato reconstruido campo a campo a partir do codigo.
// O que este teste protege: se alguem mudar o NOME de um campo lido pelo parser,
// a fixture deixa de ser reconhecida e o teste quebra aqui, nao em producao.
import { assertEquals, assert } from "jsr:@std/assert@1";
import { getSchema } from "../../_shared/schemas.ts";
import { mapLalamoveStatus } from "../../_shared/orderStatus.ts";


interface Fixture {
  _nota?: string;
  event?: string;
  orderId?: string;
  timestamp?: string;
  data?: Record<string, unknown>;
  [k: string]: unknown;
}

function ler(nome: string): Fixture {
  // Caminho relativo a este arquivo: o teste roda de qualquer diretorio.
  return JSON.parse(Deno.readTextFileSync(new URL(`./${nome}`, import.meta.url)).replace(/^\uFEFF/, "")) as Fixture;
}

const ARQUIVOS = [
  "driver-assigned.v2.json",
  "order-status-changed.v3.json",
  "order-picked-up.v1.json",
  "order-cancelled.v1.json",
  "unknown-status.v2.json",
];

for (const arquivo of ARQUIVOS) {
  Deno.test(`fixture ${arquivo}: passa no schema do contrato v1`, () => {
    const bruto = ler(arquivo) as Record<string, unknown>;
    // `_nota` e documentacao; o schema e strict em relacao ao corpo do webhook
    // (nao ao objeto cru), entao removemos antes de validar.
    const { _nota: _ignorado, ...corpo } = bruto;
    const validado = getSchema("lalamove-webhook", "v1").safeParse(corpo);
    assert(validado.success, JSON.stringify(validado.success ? [] : validado.error.issues));
  });

  Deno.test(`fixture ${arquivo}: passa no schema do contrato v2`, () => {
    const bruto = ler(arquivo) as Record<string, unknown>;
    const { _nota: _ignorado, ...corpo } = bruto;
    const validado = getSchema("lalamove-webhook", "v2").safeParse(corpo);
    assert(validado.success, JSON.stringify(validado.success ? [] : validado.error.issues));
  });
}

Deno.test("driver-assigned: campos que o handler le existem", () => {
  const f = ler("driver-assigned.v2.json");
  assertEquals(f.event, "DRIVER_ASSIGNED");
  assert(typeof f.orderId === "string" && f.orderId.length > 0);
  assert(typeof f.data?.driverId === "string");
  assert(typeof f.data?.driverName === "string");
  // Telefone cru em formato humano: e o que a etapa 99 normaliza.
  assert(typeof f.data?.driverPhone === "string");
});

Deno.test("order-status-changed v3: status em data.order.status e data.status", () => {
  const f = ler("order-status-changed.v3.json");
  assertEquals(f.event, "ORDER_STATUS_CHANGED");
  const data = f.data as Record<string, unknown>;
  const order = data.order as Record<string, unknown>;
  assertEquals(data.status, order.status);
  assertEquals(mapLalamoveStatus(data.status), "PICKED_UP");
  assertEquals(mapLalamoveStatus(data.previousStatus), "ON_GOING");
});

Deno.test("order-picked-up: stopIndex numerico alimenta completed_at da parada", () => {
  const f = ler("order-picked-up.v1.json");
  assertEquals(f.event, "ORDER_PICKED_UP");
  assertEquals((f.data as Record<string, unknown>).stopIndex, 0);
});

Deno.test("order-cancelled: reason existe para a mensagem WARNING", () => {
  const f = ler("order-cancelled.v1.json");
  assertEquals(f.event, "ORDER_CANCELLED");
  assert(typeof (f.data as Record<string, unknown>).reason === "string");
});

Deno.test("unknown-status: o mapa de status recusa e o handler deve ignorar", () => {
  const f = ler("unknown-status.v2.json");
  const status = (f.data as Record<string, unknown>).status;
  assertEquals(mapLalamoveStatus(status), null);
});
