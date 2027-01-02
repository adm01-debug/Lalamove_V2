/**
 * E166 - cancelar e editar pedido na borda `lalamove-api` exigem papel E segundo
 * fator. A funcao sobe em memoria; Supabase, Lalamove e Auth sao simulados aqui e
 * nenhuma chamada sai da maquina: `pay` registra toda requisicao que nao e nem
 * Auth nem PostgREST (a Lalamove paga de verdade).
 */
import { assertEquals, assert } from "https://deno.land/std@0.224.0/assert/mod.ts";

const URL_ = "https://projeto.supabase.co";
const KEY = "chave-service-falsa";
Deno.env.set("SUPABASE_URL", URL_);
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", KEY);
Deno.env.set("SUPABASE_ANON_KEY", "anon-falsa");
Deno.env.set("LALAMOVE_API_KEY", "lk");
Deno.env.set("LALAMOVE_API_SECRET", "ls");

const b64 = (v: unknown) => btoa(JSON.stringify(v)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
const jwt = (corpo: Record<string, unknown>) =>
  `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ exp: Math.floor(Date.now() / 1000) + 3600, ...corpo })}.assinatura`;

type Papel = { id: string; aal: string; papeis: string[]; aalNoUsuario?: boolean };
const PAPEIS: Record<string, Papel> = {
  "u-op-aal1": { id: "u-op-aal1", aal: "aal1", papeis: ["operator"] },
  "u-op-aal2": { id: "u-op-aal2", aal: "aal2", papeis: ["operator"] },
  "u-op-aal1-sem-claim": { id: "u-op-aal1-sem-claim", aal: "aal1", papeis: ["operator"], aalNoUsuario: false },
  "u-op-aal2-sem-claim": { id: "u-op-aal2-sem-claim", aal: "aal2", papeis: ["operator"], aalNoUsuario: false },
  "u-ger-aal2": { id: "u-ger-aal2", aal: "aal2", papeis: ["manager"] },
  "u-ger-aal1": { id: "u-ger-aal1", aal: "aal1", papeis: ["manager"] },
  "u-adm-aal1": { id: "u-adm-aal1", aal: "aal1", papeis: ["admin"] },
  "u-adm-aal2": { id: "u-adm-aal2", aal: "aal2", papeis: ["admin"] },
  "u-sem-aal2": { id: "u-sem-aal2", aal: "aal2", papeis: [] },
};

const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });

let lalamove = 0;
let escritas = 0;
let gravacoesPorMetodo: Record<string, number> = {};
let lalamoveRegistros: string[] = [];
let lalamoveRecusaTroca = false;
let escritasLog: string[] = [];

const originalFetch = globalThis.fetch;
globalThis.fetch = ((entrada: RequestInfo | URL, init?: RequestInit) => {
  // O supabase-js chega como `fetch(url, init)` com a URL em string.
  const url = typeof entrada === "string" ? entrada : entrada instanceof URL ? entrada.toString() : entrada.url;
  const metodo = (init?.method ?? (entrada instanceof Request ? entrada.method : "GET")).toUpperCase();
  const h = new Headers(init?.headers ?? (entrada instanceof Request ? entrada.headers : undefined));
  const auth = h.get("Authorization") ?? "";
  const token = auth.replace(/^Bearer\s+/i, "");
  const payload = (t: string): Record<string, unknown> => {
    try {
      return JSON.parse(atob((t.split(".")[1] ?? "").replaceAll("-", "+").replaceAll("_", "/")));
    } catch {
      return {};
    }
  };
  if (url.includes("/auth/v1/user")) {
    const sub = String(payload(token).sub ?? "");
    const c = PAPEIS[sub];
    return Promise.resolve(
      c
        ? json({
          id: c.id,
          aud: "authenticated",
          app_metadata: {},
          user_metadata: {},
          ...(c.aalNoUsuario === false ? {} : { aal: c.aal }),
        })
        : json({ message: "invalid" }, 401),
    );
  }
  if (url.includes("/auth/v1/claims")) {
    const p = payload(token);
    // `getClaims` do supabase-js devolve `{ claims }`; o aal vem do JWT.
    return Promise.resolve(json({ claims: { sub: p.sub ?? "", aal: p.aal ?? null, role: "authenticated" } }));
  }
  if (url.includes("/rest/v1/user_roles")) {
    const userId = (/user_id=eq\.([^&]+)/.exec(url)?.[1] ?? "").replaceAll('"', "");
    const c = PAPEIS[userId];
    const linhas = c && c.papeis.length ? c.papeis.map((role) => ({ role, expires_at: null })) : [];
    return Promise.resolve(json(linhas));
  }
  if (url.includes("/rest/v1/rpc/check_network_access")) {
    // Guarda de rede: libera a chamada de teste, sem gravar nada.
    return Promise.resolve(json({ allowed: true, reason: "OK", whitelist_active: false, ip_checked: false }));
  }
  if (url.includes("/rest/v1/rpc/increment_contract_usage")) {
    // Telemetria de contrato: nao e dado do pedido nem escrita em tabela.
    return Promise.resolve(json(null));
  }
  if (url.includes("/rest/v1/")) {
    // RPCs de leitura/telemetria (contagem de contrato, guarda de rede) nao e
    // dado do pedido nem escrita em tabela.
    if (metodo !== "GET" && metodo !== "HEAD") {
      escritas++;
      gravacoesPorMetodo[metodo] = (gravacoesPorMetodo[metodo] ?? 0) + 1;
      escritasLog.push(`${metodo} ${url.split("/rest/v1/")[1]}`);
    }
    return Promise.resolve(json([]));
  }
  if (url.includes("/v3/")) {
    // Unica coisa que vai para a Lalamove de verdade: GET/POST/PATCH/DELETE em /v3/.
    lalamove++;
    lalamoveRegistros.push(`${metodo} ${url.split("/v3")[1]}`);
    if (metodo === "DELETE" && url.includes("/orders/") && !url.includes("/drivers/")) {
      // 204 e o sucesso documentado do cancelamento.
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    if (metodo === "DELETE" && url.includes("/drivers/")) {
      lalamoveRecusaTroca = true;
      return Promise.resolve(json({ errors: [{ id: "ERR", message: "motorista nao pode ser trocado agora" }] }, 409));
    }
    return Promise.resolve(json({ data: { orderId: "x", status: "ASSIGNING_DRIVER" } }));
  }
  console.log("NAO_ESPERADO", metodo, url);
  return Promise.resolve(json({ data: { orderId: "x", status: "ASSIGNING_DRIVER" } }));
}) as unknown as typeof fetch;

// `index.ts` usa `serve()` do std/http/server.ts, que sobe um servidor TCP de
// verdade ao ser importado (std 0.224). Em vez de simular `Deno.serve`, sobe-se
// a funcao numa porta efemera e se fala com ela por HTTP.
await import("./index.ts");
// O std/server.ts escuta em http://localhost:8000/ (nao le DENO_SERVE_ADDRESS).
// Se a porta 8000 ja estiver ocupada por outro processo, o teste falha aqui.
const ENDERECO = "http://localhost:8000";
const SAUDE = await new Promise<boolean>((resolve) => {
  let tentativas = 0;
  const t = setInterval(async () => {
    tentativas++;
    try {
      const r = await originalFetch(`${ENDERECO}/`);
      await r.text();
      clearInterval(t);
      resolve(true);
    } catch {
      if (tentativas > 50) {
        clearInterval(t);
        resolve(false);
      }
    }
  }, 100);
});

// Gravacao de DADO (pedido, motorista, parada, alerta, fila) — fora daqui ficam
// apenas telemetria de consulta, limite de chamadas e registro de recusa.
const escritaDeDado = (l: string) => /lalamove_orders|lalamove_stops|lalamove_status_history|lalamove_priority_fee_history|drivers|alerts|rpc\/add_job/.test(l);

async function chamar(quem: string | null, action: string, corpo: Record<string, unknown>) {
  lalamove = 0;
  escritas = 0;
  gravacoesPorMetodo = {};
  lalamoveRegistros = [];
  lalamoveRecusaTroca = false;
  escritasLog = [];
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (quem) {
    const c = PAPEIS[quem];
    headers.Authorization = `Bearer ${jwt({ sub: quem, role: "authenticated", aal: c?.aal ?? "aal1" })}`;
  }
  assert(SAUDE, "a funcao nao subiu");
  const res = await originalFetch(`${ENDERECO}/functions/v1/lalamove-api`, {
    method: "POST",
    headers,
    body: JSON.stringify({ action, ...corpo }),
  });
  const texto = await res.text();
  let corpoRes: Record<string, unknown> = {};
  try {
    corpoRes = JSON.parse(texto);
  } catch {
    corpoRes = { texto };
  }
  return { status: res.status, corpo: corpoRes, texto };
}

Deno.test("E166 cancel: operator com aal1 e recusado por 2FA, sem gravar nem chamar a Lalamove", async () => {
  const r = await chamar("u-op-aal1", "cancel", { orderId: "ord-1" });
  assertEquals(r.status, 403);
  assertEquals(r.corpo.code, "MFA_REQUIRED");
  assertEquals(lalamove, 0);
  assertEquals(escritas, 0);
});

Deno.test("E166 cancel: sem papel com aal2 e recusado, sem gravar nem chamar a Lalamove", async () => {
  const r = await chamar("u-sem-aal2", "cancel", { orderId: "ord-1" });
  assertEquals(r.status, 403);
  assertEquals(r.corpo.code, undefined);
  assertEquals(lalamove, 0);
  assertEquals(escritas, 0);
});

Deno.test("E166 cancel: papel permitido com aal2 passa a barreira de acesso", async () => {
  const r = await chamar("u-op-aal2", "cancel", { orderId: "ord-1" });
  assert(r.status !== 403, `nao deveria ser recusado por acesso: ${r.status} ${r.texto}`);
  assertEquals(r.corpo.code, undefined);
});

Deno.test("E166 edit-order: operator com aal1 e recusado por 2FA, sem chamar a Lalamove", async () => {
  const r = await chamar("u-op-aal1", "edit-order", { orderId: "ord-1" });
  assertEquals(r.status, 403);
  assertEquals(r.corpo.code, "MFA_REQUIRED");
  assertEquals(lalamove, 0);
  assertEquals(escritas, 0);
});

Deno.test("E166 edit-order: sem papel com aal2 e recusado", async () => {
  const r = await chamar("u-sem-aal2", "edit-order", { orderId: "ord-1" });
  assertEquals(r.status, 403);
  assertEquals(lalamove, 0);
  assertEquals(escritas, 0);
});

Deno.test("E166 edit-order: papel permitido com aal2 passa a barreira de acesso", async () => {
  const r = await chamar("u-op-aal2", "edit-order", { orderId: "ord-1" });
  assert(r.status !== 403, `nao deveria ser recusado por acesso: ${r.status} ${r.texto}`);
});

Deno.test("E166 change-driver: sem papel recusado e manager com aal2 passa", async () => {
  const sem = await chamar("u-sem-aal2", "change-driver", { orderId: "ord-1", driverId: "drv-2", reason: "DRIVER_UNRESPONSIVE" });
  assertEquals(sem.status, 403);
  assertEquals(sem.corpo.code, undefined);
  assertEquals(lalamove, 0);
  assertEquals(escritas, 0);

  const ok = await chamar("u-ger-aal2", "change-driver", { orderId: "ord-1", driverId: "drv-2", reason: "DRIVER_UNRESPONSIVE" });
  assert(ok.status !== 403, `manager aal2 deveria passar: ${ok.status} ${ok.texto}`);
});

Deno.test("E166 change-driver: operator com aal2 e barrado pelo gate de papel (manager), sem chamar a Lalamove", async () => {
  const r = await chamar("u-op-aal2", "change-driver", { orderId: "ord-1", driverId: "drv-2", reason: "DRIVER_UNRESPONSIVE" });
  assertEquals(r.status, 403);
  assertEquals(r.corpo.code, undefined);
  assertEquals(lalamove, 0);
  assertEquals(escritas, 0);
});

Deno.test("E166 cancel: sem aal no usuario, aal1 do JWT continua barrado por 2FA", async () => {
  const r = await chamar("u-op-aal1-sem-claim", "cancel", { orderId: "ord-1" });
  assertEquals(r.status, 403);
  assertEquals(r.corpo.code, "MFA_REQUIRED");
  assertEquals(lalamove, 0);
  assertEquals(escritas, 0);
});

Deno.test("E166 cancel: sem aal no usuario, aal2 do JWT passa a barreira de acesso", async () => {
  const r = await chamar("u-op-aal2-sem-claim", "cancel", { orderId: "ord-1" });
  assert(r.status !== 403, `nao deveria ser recusado por acesso: ${r.status} ${r.texto}`);
  assertEquals(r.corpo.code, undefined);
});


Deno.test("E166 change-driver: manager com aal1 e recusado por 2FA, sem gravar nem chamar a Lalamove", async () => {
  const r = await chamar("u-ger-aal1", "change-driver", { orderId: "ord-1", driverId: "drv-2", reason: "DRIVER_UNRESPONSIVE" });
  assertEquals(r.status, 403);
  assertEquals(r.corpo.code, "MFA_REQUIRED");
  assertEquals(lalamove, 0);
  assertEquals(escritas, 0);
});

Deno.test("E166 priority-fee: operator com aal1 e barrado pelo gate de papel (manager), sem gravar nem chamar a Lalamove", async () => {
  const r = await chamar("u-op-aal1", "priority-fee", { orderId: "ord-1", amount: 12.5 });
  assertEquals(r.status, 403);
  assertEquals(r.corpo.code, undefined);
  assertEquals(lalamove, 0);
  assertEquals(escritas, 0);
});

Deno.test("E166 priority-fee: manager com aal1 e recusado por 2FA, sem gravar nem chamar a Lalamove", async () => {
  const r = await chamar("u-ger-aal1", "priority-fee", { orderId: "ord-1", amount: 12.5 });
  assertEquals(r.status, 403);
  assertEquals(r.corpo.code, "MFA_REQUIRED");
  assertEquals(lalamove, 0);
  assertEquals(escritas, 0);
});

Deno.test("E166 priority-fee: sem papel com aal2 e recusado, sem gravar nem chamar a Lalamove", async () => {
  const r = await chamar("u-sem-aal2", "priority-fee", { orderId: "ord-1", amount: 12.5 });
  assertEquals(r.status, 403);
  assertEquals(r.corpo.code, undefined);
  assertEquals(lalamove, 0);
  assertEquals(escritas, 0);
});

Deno.test("E166 priority-fee: operator com aal2 e barrado pelo gate de papel (manager), sem chamar a Lalamove", async () => {
  const r = await chamar("u-op-aal2", "priority-fee", { orderId: "ord-1", amount: 12.5 });
  assertEquals(r.status, 403);
  assertEquals(r.corpo.code, undefined);
  assertEquals(lalamove, 0);
  assertEquals(escritas, 0);
});

Deno.test("E166 cancel com aal2 passa a barreira e chega a Lalamove; o pedido e marcado CANCELLED por quem tem papel e 2FA", async () => {
  const r = await chamar("u-op-aal2", "cancel", { orderId: "ord-1" });
  assert(r.status !== 403, `nao deveria ser recusado por acesso: ${r.status} ${r.texto}`);
  assertEquals(r.corpo.code, undefined);
  assert(lalamoveRegistros.some((l) => l.startsWith("DELETE /orders/ord-1")), `deveria chamar a Lalamove: ${lalamoveRegistros.join(",")}`);
  const dados = escritasLog.filter(escritaDeDado);
  assert(dados.some((l) => l.startsWith("PATCH lalamove_orders")), `deveria gravar o pedido: ${dados.join(",")}`);
  assertEquals(dados.filter((l) => l.includes("lalamove_stops") || l.includes("drivers")).length, 0);
});

Deno.test("E166 change-driver: manager com aal2 passa a barreira, chama a Lalamove e, recusada a troca, nao grava pedido nem historico", async () => {
  const r = await chamar("u-ger-aal2", "change-driver", { orderId: "ord-1", driverId: "drv-2", reason: "DRIVER_UNRESPONSIVE" });
  assert(r.status !== 403, `manager aal2 deveria passar: ${r.status} ${r.texto}`);
  assert(lalamoveRegistros.some((l) => l.startsWith("DELETE /orders/ord-1/drivers/drv-2")), `deveria chamar a Lalamove: ${lalamoveRegistros.join(",")}`);
  assertEquals(lalamoveRecusaTroca, true);
  const dados = escritasLog.filter(escritaDeDado);
  assertEquals(dados.filter((l) => !/query_telemetry|lalamove_rate_limits/.test(l)).length, 0);
});
