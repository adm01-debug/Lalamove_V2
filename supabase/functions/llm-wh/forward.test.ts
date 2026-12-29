import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { cabecalhosDeRepasse } from "./forward.ts";

Deno.test("repasse nao leva credencial, nem a do chamador", () => {
  const h = cabecalhosDeRepasse(
    new Headers({ authorization: "Bearer x", apikey: "x", cookie: "a=1" }),
  );
  assertEquals(Object.keys(h).sort(), ["Content-Type", "x-original-path"]);
});

Deno.test("IP escrito pelo chamador nao vira chave de rate limit", () => {
  const h = cabecalhosDeRepasse(
    new Headers({
      "cf-connecting-ip": "203.0.113.7",
      "x-forwarded-for": "10.0.0.1, 203.0.113.7",
      "x-real-ip": "10.0.0.2",
    }),
  );
  assertEquals(h["x-forwarded-for"], "203.0.113.7");
});

Deno.test("sem cf-connecting-ip vale o ultimo salto, anexado pela borda", () => {
  const h = cabecalhosDeRepasse(
    new Headers({ "x-forwarded-for": "10.0.0.1, 203.0.113.7" }),
  );
  assertEquals(h["x-forwarded-for"], "203.0.113.7");
});

Deno.test("assinatura e tipo do corpo seguem intactos", () => {
  const h = cabecalhosDeRepasse(
    new Headers({
      "x-lalamove-signature": "abc123",
      "content-type": "application/json; charset=utf-8",
    }),
  );
  assertEquals(h["x-lalamove-signature"], "abc123");
  assertEquals(h["Content-Type"], "application/json; charset=utf-8");
});

Deno.test("o caminho enviado e um que o lalamove-webhook aceita", async () => {
  const caminho = cabecalhosDeRepasse(new Headers())["x-original-path"];
  const webhook = await Deno.readTextFile(
    new URL("../lalamove-webhook/index.ts", import.meta.url),
  );
  assert(webhook.includes(`const allowedProxyPaths = ['${caminho}'];`));
});
