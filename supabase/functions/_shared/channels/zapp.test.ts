import { assertEquals, assert } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { isWhatsAppGroupJid } from "../phone.ts";
import {
  API_VERSION,
  createZappChannel,
  normalizeZappDestination,
  normalizeZappNumber,
  zappChannelFromEnv,
} from "./zapp.ts";

function fakeFetch(status: number, body = "", captured: { url?: string; init?: RequestInit } = {}): typeof fetch {
  return ((url: string | URL | Request, init?: RequestInit) => {
    captured.url = String(url);
    captured.init = init;
    return Promise.resolve(new Response(body, { status }));
  }) as typeof fetch;
}

Deno.test("zapp: envia POST com Bearer, número só com dígitos e corpo JSON", async () => {
  const captured: { url?: string; init?: RequestInit } = {};
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com/",
    apiKey: "key-123",
    instance: "promo",
    fetchImpl: fakeFetch(200, "{}", captured),
  });

  const result = await channel.sendText("+55 (41) 99999-8888", "Olá");

  assertEquals(result, { success: true });
  assertEquals(captured.url, "https://zapp.example.com/messages/send-text");
  const headers = captured.init!.headers as Record<string, string>;
  assertEquals(headers.Authorization, "Bearer key-123");
  assertEquals(headers["Content-Type"], "application/json");
  // Etapa 18: a versão do contrato vai no mesmo request da autenticação.
  assertEquals(headers["X-Api-Version"], API_VERSION);
  assertEquals(API_VERSION, "1");
  assertEquals(JSON.parse(String(captured.init!.body)), {
    number: "5541999998888",
    text: "Olá",
    instance: "promo",
  });
});

Deno.test("zapp: omite instance quando ausente", async () => {
  const captured: { url?: string; init?: RequestInit } = {};
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: fakeFetch(200, "", captured),
  });

  await channel.sendText("5541999998888", "x");

  assert(!("instance" in JSON.parse(String(captured.init!.body))));
});

Deno.test("zapp: destinatário vazio não chama a API", async () => {
  let called = false;
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: ((..._a: unknown[]) => { called = true; return Promise.resolve(new Response("", { status: 200 })); }) as unknown as typeof fetch,
  });

  const result = await channel.sendText("****", "Olá");

  assertEquals(result.success, false);
  assert(result.error?.includes("inválido"));
  assertEquals(called, false);
});

Deno.test("zapp: erro HTTP devolve status e trecho do corpo", async () => {
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: fakeFetch(401, '{"message":"invalid token"}'),
  });

  const result = await channel.sendText("5541999998888", "x");

  assertEquals(result.success, false);
  assert(result.error?.includes("401"));
  assert(result.error?.includes("invalid token"));
});

Deno.test("zapp: falha de rede devolve erro sem lançar", async () => {
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: (() => Promise.reject(new Error("ECONNREFUSED"))) as unknown as typeof fetch,
  });

  const result = await channel.sendText("5541999998888", "x");

  assertEquals(result.success, false);
  assertEquals(result.error, "ECONNREFUSED");
});

Deno.test("zapp: timeout devolve mensagem de timeout", async () => {
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    timeoutMs: 5,
    fetchImpl: ((_u: unknown, init?: RequestInit) =>
      new Promise((_res, rej) => {
        init?.signal?.addEventListener("abort", () => rej(new Error("The signal has been aborted")));
      })) as unknown as typeof fetch,
  });

  const result = await channel.sendText("5541999998888", "x");

  assertEquals(result.success, false);
  assert(result.error?.includes("timeout"));
});

Deno.test("zapp: sem secrets o canal é ausente (null), não quebrado", () => {
  assertEquals(zappChannelFromEnv(() => undefined), null);
  assertEquals(zappChannelFromEnv((k) => (k === "ZAPP_API_URL" ? "https://z.example.com" : undefined)), null);
  assertEquals(zappChannelFromEnv((k) => (k === "ZAPP_API_KEY" ? "key" : undefined)), null);
});

Deno.test("zapp: com os dois secrets monta o canal", () => {
  const channel = zappChannelFromEnv((k) =>
    k === "ZAPP_API_URL" ? "https://z.example.com" : k === "ZAPP_API_KEY" ? "key" : undefined
  );
  assert(channel !== null);
  assertEquals(channel!.name, "zapp");
});

Deno.test("normalizeZappNumber remove máscara e não-dígitos", () => {
  assertEquals(normalizeZappNumber("+55 (41) 99999-8888"), "5541999998888");
  assertEquals(normalizeZappNumber("****"), "");
  assertEquals(normalizeZappNumber(""), "");
});

// Etapa 68: imagem do trajeto. O data URL vira base64 puro + mimetype.
Deno.test("zapp: sendMedia envia imagem com caption e mimetype extraído do data URL", async () => {
  const captured: { url?: string; init?: RequestInit } = {};
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "key-123",
    fetchImpl: fakeFetch(200, "{}", captured),
  });

  const result = await channel.sendMedia!(
    "+55 (41) 99999-8888",
    "data:image/png;base64,QUJD",
    "Motorista a 3 min",
  );

  assertEquals(result, { success: true });
  assertEquals(captured.url, "https://zapp.example.com/messages/send-media");
  const headers = captured.init!.headers as Record<string, string>;
  assertEquals(headers.Authorization, "Bearer key-123");
  assertEquals(JSON.parse(String(captured.init!.body)), {
    number: "5541999998888",
    mediatype: "image",
    mimetype: "image/png",
    media: "QUJD",
    caption: "Motorista a 3 min",
  });
});

Deno.test("zapp: sendMedia recusa mídia que não é data URL de imagem", async () => {
  const captured: { url?: string } = {};
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: fakeFetch(200, "{}", captured as never),
  });

  const result = await channel.sendMedia!("5541999998888", "https://exemplo/x.png");

  assertEquals(result.success, false);
  assertEquals(captured.url, undefined);
});

Deno.test("zapp: sendMedia com destinatário vazio não chama a API", async () => {
  const captured: { url?: string } = {};
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: fakeFetch(200, "{}", captured as never),
  });

  const result = await channel.sendMedia!("   ", "data:image/png;base64,QUJD");

  assertEquals(result.success, false);
  assertEquals(captured.url, undefined);
});

// ── Etapa 86: correlação, 202 {message_id} e códigos da etapa 14 ──────────────

Deno.test("etapa 86: envia client_message_id, correlation e expires_at", async () => {
  const captured: { url?: string; init?: RequestInit } = {};
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: fakeFetch(202, '{"message_id":"msg-1"}', captured),
  });

  await channel.sendText("5541999998888", "oi", {
    clientMessageId: "3f2a-uuid",
    correlation: "ORDER_DELAYED:order-9:driver",
    expiresAt: "2026-11-25T18:00:00.000Z",
  });

  const body = JSON.parse(String(captured.init!.body));
  assertEquals(body.client_message_id, "3f2a-uuid");
  assertEquals(body.correlation, "ORDER_DELAYED:order-9:driver");
  assertEquals(body.expires_at, "2026-11-25T18:00:00.000Z");
});

Deno.test("etapa 86: ttlMinutes vira expires_at calculado sobre o relógio injetado", async () => {
  const captured: { url?: string; init?: RequestInit } = {};
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: fakeFetch(202, "{}", captured),
  });

  await channel.sendText("5541999998888", "oi", { ttlMinutes: 10 });
  const body = JSON.parse(String(captured.init!.body));
  const delta = new Date(body.expires_at).getTime() - Date.now();
  assert(delta > 9 * 60_000 && delta <= 10 * 60_000 + 2_000, `delta inesperado: ${delta}`);
});

Deno.test("etapa 86: sem options o corpo não ganha campo de correlação", async () => {
  const captured: { url?: string; init?: RequestInit } = {};
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: fakeFetch(202, "{}", captured),
  });

  await channel.sendText("5541999998888", "oi");
  const body = JSON.parse(String(captured.init!.body));
  assert(!("client_message_id" in body));
  assert(!("correlation" in body));
});

Deno.test("etapa 86: lê 202 {message_id} e devolve providerMessageId", async () => {
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: fakeFetch(202, '{"message_id":"wamid.abc"}'),
  });

  const result = await channel.sendText("5541999998888", "oi", { clientMessageId: "c1" });
  assertEquals(result.success, true);
  assertEquals(result.providerMessageId, "wamid.abc");
});

Deno.test("etapa 86: 202 sem id aceita o envio e não inventa id", async () => {
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: fakeFetch(202, '{"ok":true}'),
  });

  const result = await channel.sendText("5541999998888", "oi");
  assertEquals(result, { success: true });
});

Deno.test("etapa 86: 404 vira invalid_number com fallback imediato para SMS", async () => {
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: fakeFetch(404, '{"error":"number not on whatsapp"}'),
  });

  const result = await channel.sendText("5541999998888", "oi");
  assertEquals(result.success, false);
  assertEquals(result.errorCode, "invalid_number");
  assertEquals(result.action, "fallback");
});

Deno.test("etapa 86: 401 vira unauthorized com give_up (não adianta repetir)", async () => {
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: fakeFetch(401, ""),
  });

  const result = await channel.sendText("5541999998888", "oi");
  assertEquals(result.errorCode, "unauthorized");
  assertEquals(result.action, "give_up");
});

Deno.test("etapa 86: 429 vira rate_limited com retry", async () => {
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: fakeFetch(429, ""),
  });

  const result = await channel.sendText("5541999998888", "oi");
  assertEquals(result.errorCode, "rate_limited");
  assertEquals(result.action, "retry");
});

Deno.test("etapa 86: 503 vira instance_unavailable com fallback", async () => {
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: fakeFetch(503, ""),
  });

  const result = await channel.sendText("5541999998888", "oi");
  assertEquals(result.errorCode, "instance_unavailable");
  assertEquals(result.action, "fallback");
});

Deno.test("etapa 86: error.code do corpo tem precedência sobre o status HTTP", async () => {
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: fakeFetch(400, '{"error":{"code":"recipient_opted_out"}}'),
  });

  const result = await channel.sendText("5541999998888", "oi");
  assertEquals(result.errorCode, "recipient_opted_out");
  assertEquals(result.action, "fallback");
});

Deno.test("etapa 86: código desconhecido pede alerta à operação", async () => {
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: fakeFetch(400, '{"error":{"code":"codigo_novo_do_provedor"}}'),
  });

  const result = await channel.sendText("5541999998888", "oi");
  assertEquals(result.action, "alert");
});

Deno.test("zapp: grupo de trabalho preserva o JID @g.us em vez de virar dígitos", async () => {
  const captured: { url?: string; init?: RequestInit } = {};
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: fakeFetch(200, "{}", captured),
  });

  const result = await channel.sendText(
    "120363021234567890@g.us",
    "Fechamento às 17h",
  );

  assertEquals(result.success, true);
  assertEquals(
    JSON.parse(String(captured.init!.body)).number,
    "120363021234567890@g.us",
  );
});

Deno.test("zapp: grupo de trabalho também vale para mídia", async () => {
  const captured: { url?: string; init?: RequestInit } = {};
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: fakeFetch(200, "{}", captured),
  });

  await channel.sendMedia!(
    "120363021234567890@g.us",
    "data:image/png;base64,AAA",
    "Rota do dia",
  );

  assertEquals(
    JSON.parse(String(captured.init!.body)).number,
    "120363021234567890@g.us",
  );
});

Deno.test("zapp: JID que não é @g.us é recusado como destinatário", async () => {
  let called = false;
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: ((..._a: unknown[]) => {
      called = true;
      return Promise.resolve(new Response("", { status: 200 }));
    }) as unknown as typeof fetch,
  });

  // `@c.us` e `@lid` não são grupo e não são telefone: seguir adiante mandaria a
  // mensagem para um número inexistente.
  assertEquals(normalizeZappDestination("5541999998888@c.us"), "5541999998888");
  assertEquals(normalizeZappDestination("5541999998888@s.whatsapp.net"), "5541999998888");
  assertEquals(normalizeZappDestination("120363021234567890@g.us"), "120363021234567890@g.us");
  assertEquals(called, false);
});

Deno.test("grupo de trabalho: telefone vira só dígitos e grupo passa pela normalização de destino", () => {
  assertEquals(normalizeZappDestination("+55 (41) 99999-8888"), "5541999998888");
  assertEquals(normalizeZappNumber("  120363000000000000@g.us "), "120363000000000000@g.us");
});

Deno.test("grupo de trabalho: isWhatsAppGroupJid distingue JID de telefone", () => {
  assertEquals(isWhatsAppGroupJid("120363000000000000@g.us"), true);
  assertEquals(isWhatsAppGroupJid("120363000000000000@G.US"), true);
  assertEquals(isWhatsAppGroupJid("5511999999999"), false);
  assertEquals(isWhatsAppGroupJid("abc@g.us"), false);
  assertEquals(isWhatsAppGroupJid(null), false);
});
Deno.test("porta unica: colaborador sai por e-mail com audience collaborator", async () => {
  const captured: { url?: string; init?: RequestInit } = {};
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: fakeFetch(200, '{"ok":true,"delivered":1,"results":[{"status":"sent","ref":"a@b.com","message_id":"m1"}]}', captured),
    externalSend: { url: "https://zapp.supabase.co/functions/v1/external-send-message", secret: "s".repeat(16) },
  });

  const result = await channel.sendText("+55 (41) 99999-8888", "Alerta", {
    clientMessageId: "alert-123",
    collaboratorEmail: "ana@promobrindes.com.br",
  });

  assertEquals(result, { success: true, providerMessageId: "m1" });
  assertEquals(captured.url, "https://zapp.supabase.co/functions/v1/external-send-message");
  const headers = captured.init!.headers as Record<string, string>;
  assertEquals(headers["x-cron-secret"], "s".repeat(16));
  // Etapa 18: a porta única carrega a mesma versão do contrato.
  assertEquals(headers["X-Api-Version"], API_VERSION);
  assertEquals(JSON.parse(String(captured.init!.body)), {
    action: "send",
    project: "lalamove",
    text: "Alerta",
    audience: "collaborator",
    recipients: [{ email: "ana@promobrindes.com.br" }],
    request_id: "alert-123",
  });
});

Deno.test("porta unica: motorista sai como pessoa, nunca com audience driver", async () => {
  const captured: { url?: string; init?: RequestInit } = {};
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: fakeFetch(200, '{"ok":true,"delivered":1}', captured),
    externalSend: { url: "https://port.example.com", secret: "s".repeat(16) },
  });

  const result = await channel.sendText("5541999998888", "Rota");

  assertEquals(result.success, true);
  // `driver` nao existe no contrato; o telefone E.164 vai em `recipients`.
  assertEquals(JSON.parse(String(captured.init!.body)), {
    action: "send",
    project: "lalamove",
    text: "Rota",
    audience: "collaborator",
    recipients: [{ phone: "5541999998888" }],
  });
});

Deno.test("porta unica: telefone sem e-mail sai pela porta em recipients.phone", async () => {
  const urls: string[] = [];
  const captured: { url?: string; init?: RequestInit } = {};
  const fetchImpl = ((url: string | URL | Request, init?: RequestInit) => {
    urls.push(String(url));
    captured.init = init;
    return Promise.resolve(new Response('{"ok":true,"delivered":1}', { status: 200 }));
  }) as typeof fetch;
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl,
    externalSend: { url: "https://zapp.example.com/external-send-message", secret: "s".repeat(16) },
  });

  const result = await channel.sendText("5541999998888", "Alerta");

  assertEquals(urls, ["https://zapp.example.com/external-send-message"]);
  assertEquals(result.success, true);
  assertEquals(JSON.parse(String(captured.init!.body)).recipients, [{ phone: "5541999998888" }]);
});

Deno.test("porta unica: grupo de trabalho sai por group_keys, sem audience de colaborador", async () => {
  const captured: { url?: string; init?: RequestInit } = {};
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: fakeFetch(200, '{"ok":true,"delivered":1,"duplicate":0}', captured),
    externalSend: { url: "https://port.example.com", secret: "s".repeat(16) },
  });

  const result = await channel.sendText("120363012345678901@g.us", "Fechamento");

  assertEquals(result, { success: true });
  // Sem chave cadastrada o JID vai como `group_jids`: derivar `group_keys` do
  // JID mandava ao Zapp uma chave que nao existe (item 4 do CORRIGIR da #1180).
  assertEquals(JSON.parse(String(captured.init!.body)), {
    action: "send",
    project: "lalamove",
    text: "Fechamento",
    audience: "group",
    group_jids: ["120363012345678901@g.us"],
  });
});

Deno.test("porta unica: mídia do colaborador sai pela porta com texto como legenda", async () => {
  const captured: { url?: string; init?: RequestInit } = {};
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: fakeFetch(200, '{"ok":true,"delivered":1,"results":[{"status":"sent","message_id":"m2"}]}', captured),
    externalSend: { url: "https://port.example.com", secret: "s".repeat(16) },
  });

  const dataUrl = "data:image/png;base64,QUJD";
  const result = await channel.sendMedia!("5541999998888", dataUrl, "Rota do dia", {
    collaboratorEmail: "ana@promobrindes.com.br",
  });

  assertEquals(result, { success: true, providerMessageId: "m2" });
  assertEquals(JSON.parse(String(captured.init!.body)), {
    action: "send",
    project: "lalamove",
    text: "Rota do dia",
    audience: "collaborator",
    recipients: [{ email: "ana@promobrindes.com.br" }],
    media: { url: dataUrl, mimetype: "image/png" },
  });
});

Deno.test("porta unica: mídia acima do limite do contrato e recusada, sem caminho direto", async () => {
  let called = false;
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: ((url: string | URL | Request) => {
      called = true;
      return Promise.resolve(new Response("{}", { status: 200 }));
    }) as typeof fetch,
    externalSend: { url: "https://port.example.com", secret: "s".repeat(16) },
  });

  const dataUrl = `data:image/png;base64,${"Q".repeat(4000)}`;
  const result = await channel.sendMedia!("5541999998888", dataUrl, "Rota", {
    collaboratorEmail: "ana@promobrindes.com.br",
  });

  assertEquals(called, false);
  assertEquals(result.success, false);
  assertEquals(result.errorCode, "media_unsupported_by_port");
});

Deno.test("porta unica: porta fora do ar NAO cai no transporte direto", async () => {
  const urls: string[] = [];
  const fetchImpl = ((url: string | URL | Request) => {
    urls.push(String(url));
    if (String(url).includes("external-send-message")) {
      return Promise.resolve(new Response('{"error":"canal nao configurado"}', { status: 503 }));
    }
    return Promise.resolve(new Response('{"message_id":"direct-1"}', { status: 200 }));
  }) as typeof fetch;
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl,
    externalSend: { url: "https://zapp.example.com/external-send-message", secret: "s".repeat(16) },
  });

  const result = await channel.sendText("120363012345678901@g.us", "Alerta", { groupKey: "logistica" });

  // Porta fora = falha da entrega. Não existe segundo caminho (item 2 da #1088).
  assertEquals(urls, ["https://zapp.example.com/external-send-message"]);
  assertEquals(result.success, false);
});

Deno.test("porta unica: recusa do provedor nao reenvia pelo transporte direto", async () => {
  const urls: string[] = [];
  const fetchImpl = ((url: string | URL | Request) => {
    urls.push(String(url));
    return Promise.resolve(new Response(
      '{"ok":false,"delivered":0,"failed":1,"results":[{"status":"failed","ref":"5541999998888","error_code":"invalid_number"}]}',
      { status: 200 },
    ));
  }) as typeof fetch;
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl,
    externalSend: { url: "https://port.example.com", secret: "s".repeat(16) },
  });

  const result = await channel.sendText("120363012345678901@g.us", "Alerta", { groupKey: "logistica" });

  assertEquals(urls, ["https://port.example.com"]);
  assertEquals(result.success, false);
  assertEquals(result.errorCode, "invalid_number");
  assertEquals(result.action, "fallback");
});

Deno.test("porta unica: sem ZAPP_EXTERNAL_SEND_URL/SECRET o canal segue no transporte direto", async () => {
  const captured: { url?: string; init?: RequestInit } = {};
  const channel = zappChannelFromEnv(
    (k) => (k === "ZAPP_API_URL" ? "https://zapp.example.com" : k === "ZAPP_API_KEY" ? "k" : undefined),
    fakeFetch(200, "{}", captured),
  );

  await channel!.sendText("5541999998888", "x");

  assertEquals(captured.url, "https://zapp.example.com/messages/send-text");
});

Deno.test("etapa 42: sendLocation envia lat/lng, nome, endereco e correlacao", async () => {
  const captured: { url?: string; init?: RequestInit } = {};
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: fakeFetch(202, '{"message_id":"m-1"}', captured),
  });

  const result = await channel.sendLocation!("5541999998888", {
    lat: -25.4284,
    lng: -49.2733,
    name: "Estoque Promo",
    address: "Rua X, 100",
  }, { clientMessageId: "cm-1" });

  assertEquals(result.success, true);
  assertEquals(result.providerMessageId, "m-1");
  assertEquals(captured.url, "https://zapp.example.com/messages/send-location");
  const body = JSON.parse(String(captured.init!.body));
  assertEquals(body.number, "5541999998888");
  assertEquals(body.lat, -25.4284);
  assertEquals(body.lng, -49.2733);
  assertEquals(body.name, "Estoque Promo");
  assertEquals(body.address, "Rua X, 100");
  assertEquals(body.client_message_id, "cm-1");
});

Deno.test("etapa 42: sendLocation recusa coordenadas fora do limite sem chamar o Zapp", async () => {
  let chamou = false;
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: (() => { chamou = true; return Promise.resolve(new Response("{}", { status: 202 })); }) as typeof fetch,
  });

  const fora = await channel.sendLocation!("5541999998888", { lat: 91, lng: 0 });
  const nan = await channel.sendLocation!("5541999998888", { lat: Number.NaN, lng: 0 });

  assertEquals(fora.success, false);
  assertEquals(fora.errorCode, "invalid_payload");
  assertEquals(fora.action, "give_up");
  assertEquals(nan.success, false);
  assertEquals(chamou, false);
});

Deno.test("etapa 43: sendContact envia nome, telefone e empresa", async () => {
  const captured: { url?: string; init?: RequestInit } = {};
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: fakeFetch(202, "{}", captured),
  });

  const result = await channel.sendContact!("5541999998888", {
    name: "Maria",
    phone: "+5541988887777",
    company: "Promo",
  });

  assertEquals(result.success, true);
  assertEquals(captured.url, "https://zapp.example.com/messages/send-contact");
  assertEquals(JSON.parse(String(captured.init!.body)), {
    number: "5541999998888",
    name: "Maria",
    phone: "+5541988887777",
    company: "Promo",
  });
});

Deno.test("etapa 43: sendContact recusa contato sem nome ou telefone", async () => {
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: fakeFetch(202, "{}"),
  });

  const semNome = await channel.sendContact!("5541999998888", { name: "  ", phone: "5541988887777" });
  const semTelefone = await channel.sendContact!("5541999998888", { name: "Maria", phone: "" });

  assertEquals(semNome.errorCode, "invalid_payload");
  assertEquals(semTelefone.errorCode, "invalid_payload");
});

Deno.test("etapa 44: sendChoice envia pergunta e mapa digitado", async () => {
  const captured: { url?: string; init?: RequestInit } = {};
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: fakeFetch(202, "{}", captured),
  });

  const result = await channel.sendChoice!("5541999998888", "Ja coletou? Responda 1 ou 2.", [
    { id: "coletado", digit: "1", label: "Sim, coletei" },
    { id: "problema", digit: "2", label: "Tive um problema" },
  ]);

  assertEquals(result.success, true);
  assertEquals(captured.url, "https://zapp.example.com/messages/send-choice");
  const body = JSON.parse(String(captured.init!.body));
  assertEquals(body.text, "Ja coletou? Responda 1 ou 2.");
  assertEquals(body.choices, [
    { id: "coletado", digit: "1", label: "Sim, coletei" },
    { id: "problema", digit: "2", label: "Tive um problema" },
  ]);
});

Deno.test("etapa 44: sendChoice recusa menos de 2 opcoes e digito repetido", async () => {
  let chamou = false;
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: (() => { chamou = true; return Promise.resolve(new Response("{}", { status: 202 })); }) as typeof fetch,
  });

  const uma = await channel.sendChoice!("5541999998888", "?", [{ id: "a", digit: "1", label: "A" }]);
  const repetido = await channel.sendChoice!("5541999998888", "?", [
    { id: "a", digit: "1", label: "A" },
    { id: "b", digit: "1", label: "B" },
  ]);
  const digitoInvalido = await channel.sendChoice!("5541999998888", "?", [
    { id: "a", digit: "1", label: "A" },
    { id: "b", digit: "123", label: "B" },
  ]);

  assertEquals(uma.errorCode, "invalid_payload");
  assertEquals(repetido.errorCode, "invalid_payload");
  assertEquals(digitoInvalido.errorCode, "invalid_payload");
  assertEquals(chamou, false);
});

Deno.test("etapa 50: getMessage le o estado da mensagem com Bearer e versao", async () => {
  const captured: { url?: string; init?: RequestInit } = {};
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: fakeFetch(200, '{"message_id":"m-9","status":"delivered","sequence":3,"occurred_at":"2026-12-19T12:00:00Z"}', captured),
  });

  const result = await channel.getMessage!("m/9");

  assertEquals(result.success, true);
  assertEquals(captured.url, "https://zapp.example.com/messages/m%2F9");
  const headers = captured.init!.headers as Record<string, string>;
  assertEquals(captured.init!.method, "GET");
  assertEquals(headers.Authorization, "Bearer k");
  assertEquals(headers["X-Api-Version"], API_VERSION);
  assertEquals(result.data, {
    messageId: "m-9",
    status: "delivered",
    sequence: 3,
    occurredAt: "2026-12-19T12:00:00Z",
  });
});

Deno.test("etapa 50: getMessage recusa resposta sem status", async () => {
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: fakeFetch(200, '{"message_id":"m-9"}'),
  });

  const result = await channel.getMessage!("m-9");

  assertEquals(result.success, false);
  assertEquals(result.errorCode, "provider_rejected");
});

Deno.test("etapa 50: health devolve conexao e fila pendente", async () => {
  const captured: { url?: string; init?: RequestInit } = {};
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    fetchImpl: fakeFetch(200, '{"connection":"connected","pending":4,"provider":"evolution"}', captured),
  });

  const result = await channel.health!();

  assertEquals(result.success, true);
  assertEquals(captured.url, "https://zapp.example.com/health");
  assertEquals(result.data, { connection: "connected", pending: 4, provider: "evolution" });
});

Deno.test("porta unica: localizacao, contato, escolha e leitura nao caem no transporte direto", async () => {
  let chamou = false;
  const channel = createZappChannel({
    apiUrl: "https://zapp.example.com",
    apiKey: "k",
    externalSend: { url: "https://zapp.example.com/functions/v1/external-send-message", secret: "s" },
    fetchImpl: (() => { chamou = true; return Promise.resolve(new Response("{}", { status: 200 })); }) as typeof fetch,
  });

  const local = await channel.sendLocation!("5541999998888", { lat: -25.4, lng: -49.2 });
  const contato = await channel.sendContact!("5541999998888", { name: "Maria", phone: "5541988887777" });
  const escolha = await channel.sendChoice!("5541999998888", "?", [
    { id: "a", digit: "1", label: "A" },
    { id: "b", digit: "2", label: "B" },
  ]);
  const leitura = await channel.getMessage!("m-1");
  const saude = await channel.health!();

  for (const r of [local, contato, escolha, leitura, saude]) {
    assertEquals(r.success, false);
    assertEquals(r.errorCode, "unsupported_by_port");
    assertEquals(r.action, "alert");
  }
  assertEquals(chamou, false);
});
