import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { renovarTokenBitrix24, tokenExpirado, type RefreshDeps } from "./bitrix24-token.ts";

const AGORA = Date.parse("2026-11-28T12:00:00.000Z");

function ambiente(valores: Record<string, string>) {
  return { get: (nome: string) => valores[nome] } as Pick<typeof Deno.env, "get">;
}

const TOKEN: Parameters<typeof renovarTokenBitrix24>[1] = {
  id: "t1",
  access_token: "acesso-antigo",
  refresh_token: "refresh-antigo",
  expires_at: "2026-11-01T00:00:00.000Z",
  domain: "empresa.bitrix24.com.br",
};

function deps(
  resposta: Response | Error,
  persistir: RefreshDeps["persistir"] = async () => ({ error: null }),
) {
  const chamadas: string[] = [];
  const d: RefreshDeps = {
    env: ambiente({ BITRIX24_CLIENT_ID: "id", BITRIX24_CLIENT_SECRET: "segredo" }),
    fetch: ((entrada: RequestInfo | URL) => {
      chamadas.push(String(entrada));
      if (resposta instanceof Error) return Promise.reject(resposta);
      return Promise.resolve(resposta.clone());
    }) as typeof fetch,
    domain: "empresa.bitrix24.com.br",
    persistir,
    agora: () => AGORA,
  };
  return { d, chamadas };
}

function json(corpo: unknown, status = 200) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

Deno.test("tokenExpirado: data no passado expira", () => {
  assertEquals(tokenExpirado("2026-11-01T00:00:00.000Z", AGORA), true);
});

Deno.test("tokenExpirado: data no futuro vale", () => {
  assertEquals(tokenExpirado("2026-12-01T00:00:00.000Z", AGORA), false);
});

Deno.test("tokenExpirado: data vazia conta como expirada", () => {
  assertEquals(tokenExpirado(null, AGORA), true);
  assertEquals(tokenExpirado("", AGORA), true);
});

Deno.test("tokenExpirado: data ilegivel conta como expirada", () => {
  assertEquals(tokenExpirado("nao-e-data", AGORA), true);
});

Deno.test("renovar: sucesso devolve o access_token NOVO", async () => {
  const gravados: unknown[] = [];
  const { d } = deps(
    json({ access_token: "acesso-novo", refresh_token: "refresh-novo", expires_in: 3600 }),
    async (novos) => {
      gravados.push(novos);
      return { error: null };
    },
  );
  const r = await renovarTokenBitrix24(d, TOKEN);
  assertEquals(r.ok, true);
  if (r.ok) assertEquals(r.accessToken, "acesso-novo");
  assertEquals(gravados.length, 1);
});

Deno.test("renovar: grava o refresh_token rotacionado", async () => {
  let salvo: { access_token: string; refresh_token: string; expires_at: string } | null = null;
  const { d } = deps(
    json({ access_token: "novo", refresh_token: "refresh-rotacionado", expires_in: 3600 }),
    async (novos) => {
      salvo = novos;
      return { error: null };
    },
  );
  await renovarTokenBitrix24(d, TOKEN);
  assertEquals(salvo!.refresh_token, "refresh-rotacionado");
  assertEquals(salvo!.access_token, "novo");
});

Deno.test("renovar: expires_at respeita o expires_in menos a margem de 60s", async () => {
  let salvo: { expires_at: string } | null = null;
  const { d } = deps(json({ access_token: "a", refresh_token: "r", expires_in: 3600 }), async (n) => {
    salvo = n;
    return { error: null };
  });
  await renovarTokenBitrix24(d, TOKEN);
  assertEquals(salvo!.expires_at, new Date(AGORA + (3600 - 60) * 1000).toISOString());
});

Deno.test("renovar: provedor devolve error -> erro legivel, nao RangeError/500", async () => {
  const { d } = deps(
    json({ error: "invalid_grant", error_description: "refresh token expirado" }),
  );
  const r = await renovarTokenBitrix24(d, TOKEN);
  assertEquals(r.ok, false);
  if (!r.ok) {
    assertEquals(r.status, 400);
    assertEquals(r.error, "invalid_grant");
    assertEquals(r.detalhe, "refresh token expirado");
  }
});

Deno.test("renovar: 401 do provedor vira 400 (credencial, nao indisponibilidade)", async () => {
  const { d } = deps(json({ error: "invalid_client" }, 401));
  const r = await renovarTokenBitrix24(d, TOKEN);
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.status, 400);
});

Deno.test("renovar: 500 do provedor vira 502", async () => {
  const { d } = deps(json({ erro: "boom" }, 500));
  const r = await renovarTokenBitrix24(d, TOKEN);
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.status, 502);
});

Deno.test("renovar: sem expires_in nao monta data invalida", async () => {
  const { d } = deps(json({ access_token: "a", refresh_token: "r" }));
  const r = await renovarTokenBitrix24(d, TOKEN);
  assertEquals(r.ok, false);
  if (!r.ok) {
    assertEquals(r.status, 502);
    assertEquals(r.error, "Bitrix24 devolveu token incompleto");
  }
});

Deno.test("renovar: resposta sem JSON vira 502", async () => {
  const { d } = deps(new Response("<html>erro</html>", { status: 200 }));
  const r = await renovarTokenBitrix24(d, TOKEN);
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.status, 502);
});

Deno.test("renovar: falha de rede vira 502 com detalhe", async () => {
  const { d } = deps(new TypeError("dns"));
  const r = await renovarTokenBitrix24(d, TOKEN);
  assertEquals(r.ok, false);
  if (!r.ok) {
    assertEquals(r.status, 502);
    assertEquals(r.detalhe, "dns");
  }
});

Deno.test("renovar: sem credenciais nao chama o provedor", async () => {
  const { d, chamadas } = deps(json({ access_token: "a", expires_in: 1 }));
  d.env = ambiente({});
  const r = await renovarTokenBitrix24(d, TOKEN);
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.error, "Missing Bitrix24 credentials");
  assertEquals(chamadas.length, 0);
});

Deno.test("renovar: falha ao gravar aborta com 500 (refresh ja rotacionado no Bitrix)", async () => {
  const { d } = deps(
    json({ access_token: "a", refresh_token: "r2", expires_in: 3600 }),
    async () => ({ error: { message: "conexao caiu" } }),
  );
  const r = await renovarTokenBitrix24(d, TOKEN);
  assertEquals(r.ok, false);
  if (!r.ok) {
    assertEquals(r.status, 500);
    assertEquals(r.detalhe, "conexao caiu");
  }
});