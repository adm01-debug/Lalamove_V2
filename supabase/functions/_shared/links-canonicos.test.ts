import { assertEquals } from "jsr:@std/assert@1";
import {
  APP_URL_PADRAO,
  baseUrlDoApp,
  comLinkCanonico,
  linkCanonicoDaNotificacao,
  linkCanonicoDoAlerta,
  linkCanonicoDoItem,
  linkCanonicoDoMotorista,
  linkCanonicoDoPedido,
} from "./links-canonicos.ts";

Deno.test("links canonicos: pedido, motorista, item e alerta usam o contrato da etapa 162", () => {
  assertEquals(linkCanonicoDoPedido("o-1", "https://app.test"), "https://app.test/orders?pedido=o-1");
  assertEquals(linkCanonicoDoMotorista("d-1", "https://app.test"), "https://app.test/live-map?motorista=d-1");
  assertEquals(linkCanonicoDoItem("a-1", "https://app.test"), "https://app.test/approvals?item=a-1");
  assertEquals(linkCanonicoDoAlerta("al-1", "https://app.test"), "https://app.test/alerts?alerta=al-1");
});

Deno.test("links canonicos: id vazio ou com espacos vira null/encoded", () => {
  assertEquals(linkCanonicoDoPedido("", "https://app.test"), null);
  assertEquals(linkCanonicoDoPedido("  ", "https://app.test"), null);
  assertEquals(linkCanonicoDoPedido(null, "https://app.test"), null);
  assertEquals(linkCanonicoDoPedido("a/b c", "https://app.test"), "https://app.test/orders?pedido=a%2Fb%20c");
});

Deno.test("links canonicos: baseUrlDoApp usa APP_URL quando http(s) e cai no alias de producao", () => {
  const env = (valor?: string) => ({ get: (k: string) => (k === "APP_URL" ? valor : undefined) });
  assertEquals(baseUrlDoApp(env("https://meu.app/")), "https://meu.app");
  assertEquals(baseUrlDoApp(env("javascript:alert(1)")), APP_URL_PADRAO);
  assertEquals(baseUrlDoApp(env(undefined)), APP_URL_PADRAO);
});

Deno.test("links canonicos: notificacao prefere item > pedido > motorista > alerta", () => {
  const base = "https://app.test";
  assertEquals(linkCanonicoDaNotificacao({ orderId: "o", driverId: "d", alertId: "al", itemId: "i", base }), `${base}/approvals?item=i`);
  assertEquals(linkCanonicoDaNotificacao({ orderId: "o", driverId: "d", alertId: "al", base }), `${base}/orders?pedido=o`);
  assertEquals(linkCanonicoDaNotificacao({ driverId: "d", alertId: "al", base }), `${base}/live-map?motorista=d`);
  assertEquals(linkCanonicoDaNotificacao({ alertId: "al", base }), `${base}/alerts?alerta=al`);
  assertEquals(linkCanonicoDaNotificacao({ base }), null);
});

Deno.test("links canonicos: comLinkCanonico anexa uma vez e nao duplica", () => {
  const link = "https://app.test/orders?pedido=o";
  const uma = comLinkCanonico("Ola", link);
  assertEquals(uma, `Ola\n\n🔗 ${link}`);
  assertEquals(comLinkCanonico(uma, link), uma);
  assertEquals(comLinkCanonico("Ola", null), "Ola");
});
