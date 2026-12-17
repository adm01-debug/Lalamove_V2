// Item 849: o horario agendado da coleta so era enviado na cotacao. Sem gravar
// em `lalamove_orders.scheduled_at`, o lembrete ao motorista (auto-notices), o
// alerta de atraso do job-worker e a sincronizacao com o Bitrix liam null.
import { assert } from "https://deno.land/std@0.224.0/assert/mod.ts";

const fonte = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
const schema = await Deno.readTextFile(
  new URL("../_shared/schemas.ts", import.meta.url),
);

Deno.test("o INSERT do pedido grava scheduled_at", () => {
  const inicio = fonte.indexOf("case 'order':");
  assert(inicio > -1, "o case 'order' sumiu de lalamove-api/index.ts");
  const bloco = fonte.slice(inicio, fonte.indexOf("if (insertError)", inicio));
  assert(
    bloco.includes("scheduled_at:"),
    "o INSERT do pedido precisa gravar scheduled_at, senao o lembrete ao motorista nunca dispara",
  );
  assert(
    bloco.includes(".scheduleAt"),
    "o valor tem de vir do scheduleAt do corpo, no formato UTC ISO-8601",
  );
});

Deno.test("schedule_at e null (e nao undefined) quando o pedido nao e agendado", () => {
  // `undefined` some do payload do PostgREST e o INSERT herdaria o default da
  // coluna; `null` deixa explicito que aquele pedido nao tem agendamento.
  const bloco = fonte.slice(fonte.indexOf("scheduled_at:"));
  assert(
    bloco.slice(0, 400).includes(": null"),
    "scheduled_at precisa cair em null quando scheduleAt nao vem no corpo",
  );
});

Deno.test("o contrato da acao order aceita scheduleAt", () => {
  const inicio = schema.indexOf('action: z.literal("order")');
  assert(inicio > -1, "o schema da acao order sumiu de _shared/schemas.ts");
  const bloco = schema.slice(inicio, schema.indexOf("z.object(", inicio + 10));
  assert(
    bloco.includes("scheduleAt:"),
    "sem scheduleAt no schema a edge descarta o campo antes de gravar",
  );
});
