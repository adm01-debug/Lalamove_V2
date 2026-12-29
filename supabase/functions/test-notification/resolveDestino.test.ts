import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import type { WebhookLookupClient } from "./webhook.ts";
import { resolveDestino } from "./resolveDestino.ts";

type Linha = Record<string, unknown>;

function fake(rows: Linha[] | null, error: unknown = null) {
  const calls: string[] = [];
  const client = {
    from(table: string) {
      calls.push("from:" + table);
      return {
        select(cols: string) {
          calls.push("select:" + cols);
          const cadeia = {
            eq(col: string, val: string) {
              calls.push("eq:" + col + "=" + val);
              return cadeia;
            },
            not() {
              return cadeia;
            },
            order(col2: string) {
              calls.push("order:" + col2);
              return cadeia;
            },
            limit(n: number) {
              calls.push("limit:" + String(n));
              return Promise.resolve({ data: rows, error });
            },
          };
          return cadeia;
        },
      };
    },
  };
  return { client: client as unknown as WebhookLookupClient, calls };
}

const WHATSAPP = [
  { whatsapp_numbers: ["+5511999990000", "+5511988880000"] },
];

Deno.test("whatsapp dentro da configuracao e aceito", async () => {
  const { client, calls } = fake(WHATSAPP);
  const r = await resolveDestino(client, "INTEGRATION_FAILURE", "whatsapp", [
    "+5511999990000",
  ]);
  assertEquals(r, { ok: true, recipients: ["+5511999990000"] });
  assertEquals(calls[1], "select:whatsapp_numbers");
  assertEquals(calls[2], "eq:alert_type=INTEGRATION_FAILURE");
});

Deno.test("whatsapp fora da configuracao e recusado", async () => {
  const { client } = fake(WHATSAPP);
  const r = await resolveDestino(client, "INTEGRATION_FAILURE", "whatsapp", [
    "+5511900000000",
  ]);
  assertEquals(r.ok, false);
});

Deno.test("um destinatario fora ja recusa o lote inteiro", async () => {
  const { client } = fake(WHATSAPP);
  const r = await resolveDestino(client, "INTEGRATION_FAILURE", "whatsapp", [
    "+5511999990000",
    "+5511900000000",
  ]);
  assertEquals(r.ok, false);
});

Deno.test("e-mail compara sem diferenciar maiusculas", async () => {
  const { client } = fake([{ email_addresses: ["Admin@Promo.com"] }]);
  assertEquals(
    await resolveDestino(client, "X", "email", ["admin@promo.com"]),
    { ok: true, recipients: ["admin@promo.com"] },
  );
});

Deno.test("sem recipients herda os da configuracao (nada e bloqueado)", async () => {
  const { client, calls } = fake(WHATSAPP);
  assertEquals(await resolveDestino(client, "X", "whatsapp", []), {
    ok: true,
    recipients: undefined,
  });
  assertEquals(calls.length, 0);
});

Deno.test("alerta sem destinatario configurado recusa envio ad-hoc", async () => {
  assertEquals((await resolveDestino(fake([]).client, "X", "slack", ["#geral"])).ok, false);
  assertEquals((await resolveDestino(fake(null, new Error("x")).client, "X", "slack", ["#geral"])).ok, false);
});

Deno.test("canal n8n nao passa pela checagem de destinatario", async () => {
  const { client, calls } = fake(WHATSAPP);
  assertEquals(await resolveDestino(client, "X", "n8n", ["qualquer"]), {
    ok: true,
    recipients: ["qualquer"],
  });
  assertEquals(calls.length, 0);
});

Deno.test("alerta com mais de uma linha por canal: uniao das linhas e aceita", async () => {
  const { client } = fake([
    { whatsapp_numbers: ["+5511999990000"] },
    { whatsapp_numbers: ["+5511977770000"] },
  ]);
  assertEquals(
    await resolveDestino(client, "DRIVER_STOPPED", "whatsapp", ["+5511977770000"]),
    { ok: true, recipients: ["+5511977770000"] },
  );
});

Deno.test("canal zapp de colaborador le zapp_recipients e recusa destinatario fora", async () => {
  const { client, calls } = fake([
    { zapp_recipients: ["maria@promo.com.br", "+5541999998888"] },
  ]);
  const dentro = await resolveDestino(client, "LATE_DELIVERY", "zapp", [
    "MARIA@promo.com.br",
  ]);
  assertEquals(dentro, { ok: true, recipients: ["MARIA@promo.com.br"] });
  assertEquals(calls[1], "select:zapp_recipients");
  const fora = await resolveDestino(client, "LATE_DELIVERY", "zapp", ["outro@promo.com.br"]);
  assertEquals(fora.ok, false);
});
