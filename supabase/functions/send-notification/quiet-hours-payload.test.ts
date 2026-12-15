import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  aplicarNomeDoContato,
  payloadDoReenvio,
} from "./quiet-hours-payload.ts";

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
  // Janela de tras para frente: o payload e montado antes do insert.
  const bloco = src.slice(Math.max(0, posInsert - 2600), posInsert + 300);
  assertEquals(bloco.includes("payloadDoReenvio("), true);
  assertEquals(bloco.includes("isServiceRoleCaller(req)"), true);
});

// Item 763 (segunda parte): o nome do contato tambem e escrita do chamador.
Deno.test("nome do contato do servidor substitui o nome enviado pelo chamador", () => {
  const corpo = aplicarNomeDoContato(
    {
      metadata: {
        recipients: [
          { channel: "whatsapp", to: "+5511999998888", name: "Golpe do Pix" },
          { channel: "whatsapp", to: "+5511911112222", name: "Outro" },
        ],
      },
    },
    "Maria Souza",
  );
  const lista = (corpo.metadata as Record<string, unknown>).recipients as Array<
    Record<string, unknown>
  >;
  assertEquals(lista[0].name, "Maria Souza");
  assertEquals(lista[0].to, "+5511999998888");
  assertEquals(lista[1].name, "Outro");
  assertEquals(lista.length, 2);
});

Deno.test("sem nome do servidor, o nome do chamador sai", () => {
  const corpo = aplicarNomeDoContato(
    { metadata: { recipients: [{ channel: "whatsapp", to: "+55", name: "Falso" }] } },
    null,
  );
  const lista = (corpo.metadata as Record<string, unknown>).recipients as Array<
    Record<string, unknown>
  >;
  assertEquals("name" in lista[0], false);
  assertEquals(lista[0].to, "+55");
});

Deno.test("sem destinatario, nada muda", () => {
  const corpo = aplicarNomeDoContato({ metadata: { order_ref: "ABC" } }, "Maria");
  assertEquals(corpo.metadata, { order_ref: "ABC" });
});

// Guarda de fonte: o reenvio noturno recompoe o nome a partir do banco quando
// quem chamou nao e service_role.
Deno.test("o agendamento de silencio recompoe o nome do contato", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  assertEquals(src.includes("aplicarNomeDoContato(payload, nomeDoContato"), true);
  assertEquals(src.includes("nomeDoContatoDoPedido(supabase, metadata)"), true);
});
