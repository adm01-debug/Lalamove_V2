import { assert, assertEquals } from "jsr:@std/assert@1";
import { STATUS_IN_PROGRESS } from "../_shared/order-status-vocabulary.ts";

Deno.test("analise de rotas inclui todo pedido com motorista", async () => {
  assertEquals([...STATUS_IN_PROGRESS], ["MATCHED", "ON_GOING", "PICKED_UP", "DELIVERING"]);
  const fonte = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  assert(fonte.includes(".in('status', [...STATUS_IN_PROGRESS])"), "lista literal de volta");
});
