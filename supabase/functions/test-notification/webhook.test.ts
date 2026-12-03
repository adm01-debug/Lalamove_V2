import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  listKnownWebhookHosts,
  resolveN8nTarget,
  resolveN8nWebhook,
  type WebhookLookupClient,
} from "./webhook.ts";

function fake(
  rows: Array<{ n8n_webhook_url: string | null }> | null,
  error: unknown = null,
) {
  const calls: string[] = [];
  const client = {
    from(table: string) {
      calls.push("from:" + table);
      return {
        select() {
          const cadeia = {
            eq(col: string, val: string) {
              calls.push("eq:" + col + "=" + val);
              return cadeia;
            },
            not(c: string, op: string, v: unknown) {
              calls.push("not:" + c + ":" + op + ":" + String(v));
              return cadeia;
            },
            order(c2: string) {
              calls.push("order:" + c2);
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
Deno.test("URL configurada no alerta sempre vence o corpo", () => {
  assertEquals(
    resolveN8nTarget("https://n8n.interno/webhook/abc", "https://evil.tld/x", []),
    { url: "https://n8n.interno/webhook/abc", error: false },
  );
});

Deno.test("sem URL no alerta e sem corpo: nada a chamar", () => {
  assertEquals(resolveN8nTarget(null, undefined, ["n8n.interno"]), {
    url: null,
    error: false,
  });
});

Deno.test("corpo http e recusado (SSRF por downgrade)", () => {
  assertEquals(resolveN8nTarget(null, "http://n8n.interno/webhook/x", ["n8n.interno"]), {
    url: null,
    error: true,
  });
});

Deno.test("corpo com host desconhecido e recusado", () => {
  assertEquals(resolveN8nTarget(null, "https://127.0.0.1:8080/x", ["n8n.interno"]), {
    url: null,
    error: true,
  });
  assertEquals(resolveN8nTarget(null, "https://evil.tld/x", ["n8n.interno"]), {
    url: null,
    error: true,
  });
});

Deno.test("corpo de host ja conhecido em https e aceito", () => {
  assertEquals(
    resolveN8nTarget(null, "https://n8n.interno/webhook/outro", ["n8n.interno"]),
    { url: "https://n8n.interno/webhook/outro", error: false },
  );
});

Deno.test("corpo que nao e URL e recusado", () => {
  assertEquals(resolveN8nTarget(null, "n8n.interno/webhook", ["n8n.interno"]), {
    url: null,
    error: true,
  });
});

Deno.test("listKnownWebhookHosts agrega os hosts distintos e ignora invalidos", async () => {
  const rows = [
    { n8n_webhook_url: "https://n8n.interno/webhook/a" },
    { n8n_webhook_url: "https://n8n.interno/webhook/b" },
    { n8n_webhook_url: "https://outro.interno:5678/hook" },
    { n8n_webhook_url: "http://nao-https/inx" },
    { n8n_webhook_url: "" },
    { n8n_webhook_url: null },
  ];
  assertEquals(await listKnownWebhookHosts(fake(rows).client), [
    "n8n.interno",
    "outro.interno",
  ]);
});

Deno.test("listKnownWebhookHosts devolve lista vazia em erro", async () => {
  assertEquals(await listKnownWebhookHosts(fake(null, new Error("x")).client), []);
});
