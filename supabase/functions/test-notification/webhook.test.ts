import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { resolveN8nWebhook, type WebhookLookupClient } from "./webhook.ts";

function fake(
  rows: Array<{ n8n_webhook_url: string | null }> | null,
  error: unknown = null,
) {
  const calls: string[] = [];
  const client = {
    from(table: string) {
      calls.push(`from:${table}`);
      return {
        select() {
          return {
            eq(col: string, val: string) {
              calls.push(`eq:${col}=${val}`);
              return {
                not(c: string, op: string, v: unknown) {
                  calls.push(`not:${c}:${op}:${String(v)}`);
                  return {
                    order(c2: string) {
                      calls.push(`order:${c2}`);
                      return {
                        limit: (n: number) => {
                          calls.push(`limit:${n}`);
                          return Promise.resolve({ data: rows, error });
                        },
                      };
                    },
                  };
                },
              };
            },
          };
        },
      };
    },
  };
  return { client: client as unknown as WebhookLookupClient, calls };
}

Deno.test("URL sai de alert_configurations pelo alertType, nao do corpo", async () => {
  const { client, calls } = fake([{
    n8n_webhook_url: "https://n8n.interno/webhook/abc",
  }]);
  assertEquals(await resolveN8nWebhook(client, "ORDER_CANCELLED"), {
    url: "https://n8n.interno/webhook/abc",
    error: false,
  });
  assertEquals(calls[0], "from:alert_configurations");
  assertEquals(calls[1], "eq:alert_type=ORDER_CANCELLED");
});

Deno.test("configuracao sem URL devolve null (edge cai no fallback do corpo)", async () => {
  assertEquals(await resolveN8nWebhook(fake([]).client, "X"), {
    url: null,
    error: false,
  });
  assertEquals(await resolveN8nWebhook(fake(null).client, "X"), {
    url: null,
    error: false,
  });
  assertEquals(
    await resolveN8nWebhook(fake([{ n8n_webhook_url: "   " }]).client, "X"),
    {
      url: null,
      error: false,
    },
  );
});

Deno.test("falha de leitura e sinalizada (edge para, nao usa o corpo)", async () => {
  assertEquals(
    await resolveN8nWebhook(fake(null, { message: "boom" }).client, "X"),
    {
      url: null,
      error: true,
    },
  );
});
