import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { clientIpFrom } from "./client-ip.ts";

const req = (h: Record<string, string>) =>
  new Request("https://x.test", { headers: h });

Deno.test("x-forwarded-for com um salto devolve o proprio IP", () => {
  assertEquals(
    clientIpFrom(req({ "x-forwarded-for": "203.0.113.9" })),
    "203.0.113.9",
  );
});

Deno.test("x-forwarded-for com varios saltos devolve o cliente, nao o proxy", () => {
  assertEquals(
    clientIpFrom(
      req({ "x-forwarded-for": "203.0.113.9, 70.41.3.18, 150.172.238.178" }),
    ),
    "203.0.113.9",
  );
});

Deno.test("espacos em volta do valor sao removidos", () => {
  assertEquals(
    clientIpFrom(req({ "x-forwarded-for": "  203.0.113.9  , 10.0.0.1" })),
    "203.0.113.9",
  );
});

Deno.test("cf-connecting-ip e usado quando nao ha x-forwarded-for", () => {
  assertEquals(
    clientIpFrom(req({ "cf-connecting-ip": "198.51.100.7" })),
    "198.51.100.7",
  );
});

Deno.test("x-real-ip e o ultimo recurso", () => {
  assertEquals(
    clientIpFrom(req({ "x-real-ip": "198.51.100.8" })),
    "198.51.100.8",
  );
});

Deno.test("x-forwarded-for tem prioridade sobre cf-connecting-ip", () => {
  assertEquals(
    clientIpFrom(
      req({
        "x-forwarded-for": "203.0.113.9",
        "cf-connecting-ip": "198.51.100.7",
      }),
    ),
    "203.0.113.9",
  );
});

Deno.test("sem cabecalho nenhum devolve null em vez de inventar 0.0.0.0", () => {
  assertEquals(clientIpFrom(req({})), null);
});

Deno.test("cabecalho vazio ou so espacos devolve null", () => {
  assertEquals(clientIpFrom(req({ "x-forwarded-for": "   " })), null);
  assertEquals(
    clientIpFrom(req({ "x-forwarded-for": ",10.0.0.1" })),
    ",10.0.0.1".split(",")[0].trim() || null,
  );
});

Deno.test("IPv6 passa intacto", () => {
  assertEquals(
    clientIpFrom(req({ "x-forwarded-for": "2001:db8::1" })),
    "2001:db8::1",
  );
});
