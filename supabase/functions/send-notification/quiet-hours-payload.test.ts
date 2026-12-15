import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { payloadDoReenvio } from "./quiet-hours-payload.ts";

// Item 763: chamador comum nao escolhe destinatario, nem no reenvio noturno.
Deno.test("chamador comum perde recipients do corpo e do metadata", () => {
  const corpo = payloadDoReenvio(
    { type: "ORDER_CANCELLED", order_id: "abc", recipients: ["+5511999998888"] },
    { recipients: ["+5511911112222"], order_uuid: "abc" },
    false,
  );
  assertEquals("recipients" in corpo, false);
  assertEquals("recipients" in (corpo.metadata as Record<string, unknown>), false);
  assertEquals(corpo.order_id, "abc");
  assertEquals((corpo.metadata as Record<string, unknown>).order_uuid, "abc");
});

Deno.test("service_role mantem os destinatarios ad-hoc", () => {
  const corpo = payloadDoReenvio(
    { type: "ORDER_CANCELLED", recipients: ["+5511999998888"] },
    { recipients: ["+5511911112222"] },
    true,
  );
  assertEquals(corpo.recipients, ["+5511999998888"]);
  assertEquals((corpo.metadata as Record<string, unknown>).recipients, ["+5511911112222"]);
});

Deno.test("nao muta os objetos de entrada", () => {
  const data = { recipients: ["+5511999998888"] };
  const metadata = { recipients: ["+5511911112222"] };
  payloadDoReenvio(data, metadata, false);
  assertEquals(data.recipients, ["+5511999998888"]);
  assertEquals(metadata.recipients, ["+5511911112222"]);
});

Deno.test("metadata ausente nao explode", () => {
  const corpo = payloadDoReenvio({ recipients: ["+55"] }, null, false);
  assertEquals("recipients" in corpo, false);
  assertEquals(corpo.metadata, {});
});

// Guarda de fonte: o agendamento tem de passar pelo helper, senao o corpo cru
// volta a carregar recipients para o reenvio como service_role.
Deno.test("o agendamento de silencio usa payloadDoReenvio", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  assertEquals(src.includes("payloadDoReenvio"), true);
  const posInsert = src.indexOf('from("job_queue").insert');
  assertEquals(posInsert > 0, true);
  const bloco = src.slice(posInsert, posInsert + 900);
  assertEquals(bloco.includes("payloadDoReenvio("), true);
  assertEquals(bloco.includes("isServiceRoleCaller(req)"), true);
});