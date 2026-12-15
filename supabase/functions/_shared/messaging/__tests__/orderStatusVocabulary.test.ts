import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  bitrixStageFor,
  GEO_DELIVERY_STATUSES,
  GEO_PICKUP_STATUSES,
  STATUS_FINISHED,
  STATUS_LIVE,
} from "../../order-status-vocabulary.ts";

/** Status que a migration 20261122120000 acrescentou ao enum `order_status`. */
const NOVOS = ["QUOTED", "ASSIGNING_DRIVER", "DELIVERING"];

Deno.test("vocabulario: os status novos do enum contam como pedido vivo", () => {
  const vivos: readonly string[] = STATUS_LIVE;
  for (const s of NOVOS) {
    assertEquals(vivos.includes(s), true, `${s} precisa aceitar alerta e rastreamento`);
  }
});

Deno.test("vocabulario: status novos aparecem nos gatilhos geo certos", () => {
  const coleta: readonly string[] = GEO_PICKUP_STATUSES;
  const entrega: readonly string[] = GEO_DELIVERY_STATUSES;
  assertEquals(coleta.includes("QUOTED"), true);
  assertEquals(coleta.includes("ASSIGNING_DRIVER"), true);
  assertEquals(entrega.includes("DELIVERING"), true);
});

Deno.test("vocabulario: encerrados ficam fora do pedido vivo", () => {
  const vivos: readonly string[] = STATUS_LIVE;
  const encerrados: readonly string[] = STATUS_FINISHED;
  for (const s of encerrados) assertEquals(vivos.includes(s), false);
});

Deno.test("bitrixStageFor: sem mapeamento e sem padrao devolve null (etapa preservada)", () => {
  assertEquals(bitrixStageFor("PIXELADO", new Map([["ON_GOING", "X"]])), null);
  assertEquals(bitrixStageFor(null, new Map()), null);
  assertEquals(bitrixStageFor(undefined, new Map()), null);
});

Deno.test("bitrixStageFor: mapeamento cadastrado vence o padrao do status", () => {
  assertEquals(bitrixStageFor("DELIVERING", new Map([["DELIVERING", "DT1690_730:WON"]])), "DT1690_730:WON");
  assertEquals(bitrixStageFor("ON_GOING", new Map([["ON_GOING", "PREPARATION"]])), "PREPARATION");
});

Deno.test("bitrixStageFor: status novo nao joga o negocio de volta para a primeira coluna", () => {
  assertEquals(bitrixStageFor("ASSIGNING_DRIVER", new Map()), "PREPARATION");
  assertEquals(bitrixStageFor("DELIVERING", new Map()), "EXECUTING");
});
