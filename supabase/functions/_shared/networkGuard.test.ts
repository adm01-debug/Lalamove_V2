// QA-143: guarda de rede. Os casos que importam sao os de fail-open (banco fora
// ou resposta estranha NAO pode derrubar a edge) e o de whitelist vazia, que e o
// estado real de producao hoje.
import { assertEquals } from "jsr:@std/assert@1";
import {
  checkNetworkAccess,
  clientCountry,
  clientIp,
  mensagemDeRecusa,
  type NetworkGuardClient,
} from "./networkGuard.ts";

function cliente(resposta: { data?: unknown; error?: { message: string } | null } | Error): NetworkGuardClient {
  return {
    rpc: () => {
      if (resposta instanceof Error) return Promise.reject(resposta);
      return Promise.resolve({
        data: resposta.data ?? null,
        error: resposta.error ?? null,
      });
    },
  };
}

function h(pares: Record<string, string>): Headers {
  return new Headers(pares);
}

const logs: string[] = [];
const log = (m: string) => { logs.push(m); };

Deno.test("clientIp: pega o primeiro elemento de x-forwarded-for", () => {
  assertEquals(clientIp(h({ "x-forwarded-for": "203.0.113.9, 10.0.0.1, 10.0.0.2" })), "203.0.113.9");
});

Deno.test("clientIp: prefere cf-connecting-ip ao x-forwarded-for", () => {
  assertEquals(
    clientIp(h({ "cf-connecting-ip": "198.51.100.7", "x-forwarded-for": "203.0.113.9" })),
    "198.51.100.7",
  );
});

Deno.test("clientIp: sem cabecalho devolve null (nao inventa IP)", () => {
  assertEquals(clientIp(h({})), null);
});

Deno.test("clientCountry: XX e T1 (desconhecido do Cloudflare) viram null", () => {
  assertEquals(clientCountry(h({ "cf-ipcountry": "XX" })), null);
  assertEquals(clientCountry(h({ "cf-ipcountry": "T1" })), null);
  assertEquals(clientCountry(h({ "x-vercel-ip-country": "br" })), "BR");
});

Deno.test("whitelist vazia (estado de producao) permite e diz por que", async () => {
  const acesso = await checkNetworkAccess(
    cliente({ data: { allowed: true, reason: "WHITELIST_DISABLED", whitelist_active: false, ip_checked: false } }),
    h({ "x-forwarded-for": "203.0.113.9" }),
    { log },
  );
  assertEquals(acesso.allowed, true);
  assertEquals(acesso.reason, "WHITELIST_DISABLED");
});

Deno.test("IP fora da whitelist devolve allowed=false com motivo", async () => {
  const acesso = await checkNetworkAccess(
    cliente({ data: { allowed: false, reason: "IP_NOT_WHITELISTED", whitelist_active: true, ip_checked: true } }),
    h({ "x-forwarded-for": "203.0.113.9" }),
    { log },
  );
  assertEquals(acesso.allowed, false);
  assertEquals(acesso.reason, "IP_NOT_WHITELISTED");
});

Deno.test("pais bloqueado devolve allowed=false", async () => {
  const acesso = await checkNetworkAccess(
    cliente({ data: { allowed: false, reason: "COUNTRY_BLOCKED", whitelist_active: false, ip_checked: true } }),
    h({ "cf-ipcountry": "KP" }),
    { log },
  );
  assertEquals(acesso.allowed, false);
  assertEquals(acesso.reason, "COUNTRY_BLOCKED");
});

Deno.test("fail-open: erro da RPC nao bloqueia a requisicao", async () => {
  const acesso = await checkNetworkAccess(
    cliente({ error: { message: "relation does not exist" } }),
    h({ "x-forwarded-for": "203.0.113.9" }),
    { log },
  );
  assertEquals(acesso.allowed, true);
});

Deno.test("fail-open: excecao (rede/timeout) nao bloqueia a requisicao", async () => {
  const acesso = await checkNetworkAccess(
    cliente(new Error("connection reset")),
    h({ "x-forwarded-for": "203.0.113.9" }),
    { log },
  );
  assertEquals(acesso.allowed, true);
});

Deno.test("fail-open: resposta sem `allowed` booleano nao bloqueia", async () => {
  const acesso = await checkNetworkAccess(
    cliente({ data: { reason: "OK" } }),
    h({}),
    { log },
  );
  assertEquals(acesso.allowed, true);
});

Deno.test("IP bloqueado devolve allowed=false com o motivo cadastrado", async () => {
  const acesso = await checkNetworkAccess(
    cliente({
      data: {
        allowed: false,
        reason: "IP_BLOCKED",
        blocked_reason: "brute force",
        whitelist_active: false,
        ip_checked: true,
      },
    }),
    h({ "x-forwarded-for": "203.0.113.9" }),
    { log },
  );
  assertEquals(acesso.allowed, false);
  assertEquals(acesso.reason, "IP_BLOCKED");
  assertEquals(acesso.blockedReason, "brute force");
});

Deno.test("IP_BLOCKED conta a tentativa sem segurar a resposta", async () => {
  const chamadas: Array<{ fn: string; args: Record<string, unknown> }> = [];
  const client: NetworkGuardClient = {
    rpc: (fn, args) => {
      chamadas.push({ fn, args });
      if (fn === "record_blocked_attempt") return Promise.reject(new Error("banco fora"));
      return Promise.resolve({
        data: { allowed: false, reason: "IP_BLOCKED", whitelist_active: false, ip_checked: true },
        error: null,
      });
    },
  };

  const acesso = await checkNetworkAccess(client, h({ "x-forwarded-for": "203.0.113.9" }), { log });

  assertEquals(acesso.allowed, false);
  const contagem = chamadas.find((c) => c.fn === "record_blocked_attempt");
  assertEquals(contagem?.args.p_ip, "203.0.113.9");
});

Deno.test("recusa que nao e de IP bloqueado nao conta tentativa", async () => {
  const chamadas: string[] = [];
  const client: NetworkGuardClient = {
    rpc: (fn) => {
      chamadas.push(fn);
      return Promise.resolve({
        data: { allowed: false, reason: "COUNTRY_BLOCKED", whitelist_active: false, ip_checked: true },
        error: null,
      });
    },
  };

  await checkNetworkAccess(client, h({ "cf-ipcountry": "KP" }), { log });

  assertEquals(chamadas, ["check_network_access"]);
});

Deno.test("mensagem de recusa nao vaza a configuracao interna", () => {
  const msg = mensagemDeRecusa({ allowed: false, reason: "IP_NOT_WHITELISTED", whitelistActive: true, ipChecked: true });
  assertEquals(msg.includes("whitelist"), false);
  assertEquals(msg.includes("ip_whitelist"), false);
  assertEquals(msg.toLowerCase().includes("autorizado"), true);
});

Deno.test("mensagem de recusa de IP bloqueado nao vaza a configuracao nem o motivo interno", () => {
  const msg = mensagemDeRecusa({
    allowed: false,
    reason: "IP_BLOCKED",
    whitelistActive: false,
    ipChecked: true,
    blockedReason: "brute force",
  });
  assertEquals(msg.toLowerCase().includes("bloqueado"), true);
  assertEquals(msg.includes("brute force"), false);
  assertEquals(msg.includes("blocked_ips"), false);
});
