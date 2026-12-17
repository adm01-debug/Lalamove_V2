import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  JANELA_DESAFIOS_SEGUNDOS,
  LIMITE_DESAFIOS_POR_IP,
  pedirDesafio,
} from "./limite.ts";

type Chamada = { fn: string; args: Record<string, unknown> };

function rpcFalsa(resposta: { data: unknown; error: unknown }, chamadas: Chamada[]) {
  return (fn: string, args: Record<string, unknown>) => {
    chamadas.push({ fn, args });
    return Promise.resolve(resposta);
  };
}

function pedido(headers: Record<string, string> = { "x-real-ip": "203.0.113.9" }) {
  return new Request("https://exemplo/functions/v1/passkey-login", {
    method: "POST",
    headers,
  });
}

Deno.test("pedirDesafio: devolve o desafio gerado quando o banco grava", async () => {
  const chamadas: Chamada[] = [];
  const r = await pedirDesafio(
    rpcFalsa({ data: "id-1", error: null }, chamadas),
    pedido(),
    () => "desafio-fixo",
  );
  assertEquals(r.status, 200);
  assertEquals(r.challenge, "desafio-fixo");
  assertEquals(chamadas.length, 1);
  assertEquals(chamadas[0].fn, "pedir_desafio_de_passkey");
  assertEquals(chamadas[0].args.p_challenge, "desafio-fixo");
  assertEquals(chamadas[0].args.p_limite, LIMITE_DESAFIOS_POR_IP);
  assertEquals(chamadas[0].args.p_janela_segundos, JANELA_DESAFIOS_SEGUNDOS);
  assertEquals(chamadas[0].args.p_ip, "203.0.113.9");
});

Deno.test("pedirDesafio: 429 quando o banco devolve null (limite estourado)", async () => {
  const r = await pedirDesafio(
    rpcFalsa({ data: null, error: null }, []),
    pedido(),
    () => "x",
  );
  assertEquals(r.status, 429);
  assertEquals(r.challenge, undefined);
});

Deno.test("pedirDesafio: 500 quando a RPC da erro, sem expor a mensagem do banco", async () => {
  const r = await pedirDesafio(
    rpcFalsa({
      data: null,
      error: { message: "relation public.webauthn_challenges não existe" },
    }, []),
    pedido(),
    () => "x",
  );
  assertEquals(r.status, 500);
  assertEquals(r.error?.includes("webauthn"), false);
});

Deno.test("pedirDesafio: x-forwarded-for usa o cliente, nao o proxy", async () => {
  const chamadas: Chamada[] = [];
  await pedirDesafio(
    rpcFalsa({ data: "id", error: null }, chamadas),
    pedido({ "x-forwarded-for": "198.51.100.7, 10.0.0.1, 10.0.0.2" }),
    () => "x",
  );
  assertEquals(chamadas[0].args.p_ip, "198.51.100.7");
});

Deno.test("pedirDesafio: sem cabecalho de IP manda null e nao bloqueia login", async () => {
  const chamadas: Chamada[] = [];
  const r = await pedirDesafio(
    rpcFalsa({ data: "id", error: null }, chamadas),
    pedido({}),
    () => "x",
  );
  assertEquals(chamadas[0].args.p_ip, null);
  assertEquals(r.status, 200);
});

Deno.test("pedirDesafio: gera um desafio novo a cada chamada", async () => {
  let n = 0;
  const chamadas: Chamada[] = [];
  const rpc = rpcFalsa({ data: "id", error: null }, chamadas);
  await pedirDesafio(rpc, pedido(), () => `d${++n}`);
  await pedirDesafio(rpc, pedido(), () => `d${++n}`);
  assertEquals(chamadas[0].args.p_challenge, "d1");
  assertEquals(chamadas[1].args.p_challenge, "d2");
});
