import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { createZappChannel, resetCircuitoZappParaTestes } from "./zapp.ts";

const config = (fetchImpl: typeof fetch) => ({
  apiUrl: "https://zapp-circuito.example.com",
  apiKey: "chave-teste",
  fetchImpl,
});

Deno.test("zapp: circuito abre apos 5 falhas seguidas e para de chamar o provedor", async () => {
  resetCircuitoZappParaTestes();
  try {
    let chamadas = 0;
    const canal = createZappChannel(config(
      (() => {
        chamadas += 1;
        return Promise.resolve(new Response("indisponivel", { status: 503 }));
      }) as unknown as typeof fetch,
    ));

    for (let i = 0; i < 5; i++) {
      const r = await canal.sendText("5511999999999", "ola");
      assertEquals(r.success, false);
      assertEquals(r.errorCode, "instance_unavailable");
      assertEquals(r.action, "fallback");
    }
    assertEquals(chamadas, 5);

    const bloqueado = await canal.sendText("5511999999999", "ola");
    assertEquals(bloqueado.success, false);
    assertEquals(bloqueado.errorCode, "instance_unavailable");
    assertEquals(bloqueado.action, "fallback");
    assertEquals(/circuito aberto/i.test(bloqueado.error ?? ""), true);
    assertEquals(chamadas, 5);
  } finally {
    resetCircuitoZappParaTestes();
  }
});

Deno.test("zapp: sucesso zera as falhas e erro de cliente (404) nao abre o circuito", async () => {
  resetCircuitoZappParaTestes();
  try {
    let chamadas = 0;
    let status = 404;
    const canal = createZappChannel(config(
      (() => {
        chamadas += 1;
        return Promise.resolve(new Response("", { status }));
      }) as unknown as typeof fetch,
    ));

    for (let i = 0; i < 6; i++) await canal.sendText("5511999999999", "ola");
    assertEquals(chamadas, 6);

    const falha = createZappChannel(config(
      (() => {
        chamadas += 1;
        return Promise.resolve(new Response("", { status }));
      }) as unknown as typeof fetch,
    ));
    for (let i = 0; i < 4; i++) await falha.sendText("5511999999999", "ola");
    status = 200;
    const ok = await falha.sendText("5511999999999", "ola");
    assertEquals(ok.success, true);
    status = 503;
    for (let i = 0; i < 4; i++) await falha.sendText("5511999999999", "ola");
    const quintaFalha = await falha.sendText("5511999999999", "ola");
    assertEquals(quintaFalha.success, false);
    assertEquals(/circuito aberto/i.test(quintaFalha.error ?? ""), false);
    const bloqueado = await falha.sendText("5511999999999", "ola");
    assertEquals(/circuito aberto/i.test(bloqueado.error ?? ""), true);
  } finally {
    resetCircuitoZappParaTestes();
  }
});

Deno.test("zapp: falha de rede conta para o disjuntor", async () => {
  resetCircuitoZappParaTestes();
  try {
    let chamadas = 0;
    const canal = createZappChannel(config(
      (() => {
        chamadas += 1;
        return Promise.reject(new Error("ECONNREFUSED"));
      }) as unknown as typeof fetch,
    ));
    for (let i = 0; i < 5; i++) await canal.sendText("5511999999999", "ola");
    const bloqueado = await canal.sendText("5511999999999", "ola");
    assertEquals(/circuito aberto/i.test(bloqueado.error ?? ""), true);
    assertEquals(chamadas, 5);
  } finally {
    resetCircuitoZappParaTestes();
  }
});
