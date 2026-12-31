/**
 * Papel por acao na `lalamove-uapi` e no `lalamove-gateway`, com as funcoes inteiras no ar em memoria: Supabase e
 * Lalamove sao simulados, e nenhuma chamada sai da maquina. Recusa nao pode chegar a Lalamove.
 */
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { papeisDaAcao, PAPEIS_POR_ACAO } from "./acesso.ts";
import { ocultarTelefones } from "../_shared/telefoneRestrito.ts";
import { PAPEIS_POR_ACAO as PAPEIS_DO_GATEWAY } from "../lalamove-gateway/acesso.ts";
import { getSchema } from "../_shared/schemas.ts";

const URL_ = "https://projeto.supabase.co";
const b64 = (v: unknown) => btoa(JSON.stringify(v)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
const jwt = (corpo: Record<string, unknown>) =>
  `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ exp: Math.floor(Date.now() / 1000) + 3600, ...corpo })}.assinatura`;
const ANON = jwt({ role: "anon", ref: "projeto" });
const SERVICO = jwt({ role: "service_role", ref: "projeto" });
const TELEFONE = "41987654321";

Deno.env.set("SUPABASE_URL", URL_);
Deno.env.set("SUPABASE_ANON_KEY", ANON);
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", SERVICO);
for (const v of ["LALAMOVE_UNIFIED_PROXY_URL", "LALAMOVE_UNIFIED_PROXY_KEY", "LALAMOVE_UAPI_PROXY_URL", "LALAMOVE_UAPI_PROXY_KEY"]) Deno.env.delete(v);

const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });
const redeReal = globalThis.fetch;
let lalamove: string[] = [];
let adiante: string[] = [];
let fila = 0;

globalThis.fetch = (async (entrada: RequestInfo | URL, init?: RequestInit) => {
  const url = String(entrada instanceof Request ? entrada.url : entrada);
  if (url.startsWith("http://127.0.0.1")) return redeReal(entrada, init);
  if (url.includes("lalamove.com")) {
    lalamove.push(url);
    return json({ ret: 0, data: { order_list: [{ id: "1", contacts_phone_no: TELEFONE }] } });
  }
  if (url.includes("/functions/v1/")) {
    adiante.push(url);
    return json({ ret: 0, data: {} });
  }
  const cabecalho = new Headers(init?.headers ?? (entrada instanceof Request ? entrada.headers : undefined));
  if (url.includes("/auth/v1/user")) {
    const corpo = JSON.parse(atob((cabecalho.get("Authorization") ?? "").split(".")[1]?.replaceAll("-", "+").replaceAll("_", "/") || btoa("{}")));
    return corpo.sub ? json({ id: corpo.sub, aud: "authenticated", app_metadata: {}, user_metadata: { role: "admin" } }) : json({ message: "missing sub claim" }, 403);
  }
  if (url.includes("/rest/v1/user_roles")) {
    const papel = /user_id=eq\.([a-z_]+)/.exec(url)?.[1];
    return json(papel && papel !== "sem_papel" ? [{ role: papel, expires_at: null }] : []);
  }
  if (url.includes("get_active_uapi_token")) return json([{ access_token: "a", refresh_token: "r", user_fid: "f", device_id: "d", needs_refresh: false }]);
  if (url.includes("lalamove_uapi_write_queue")) {
    fila++;
    return json({ id: "1", action: "x", status: "PENDING" }, 201);
  }
  return json([]);
}) as typeof fetch;

/** `serve` do std abre uma porta: aqui, uma livre qualquer. `Deno.serve` so entrega a funcao. */
let porta = 0;
const escutar = Deno.listen;
// O `any` e o unico jeito de trocar a funcao do runtime: o tipo real de `Deno.listen` nao aceita substituicao.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(Deno as any).listen = (o: any) => {
  const l = escutar({ ...o, hostname: "127.0.0.1", port: 0 });
  porta = (l.addr as Deno.NetAddr).port;
  return l;
};
let gateway: (req: Request) => Promise<Response> = () => Promise.reject(new Error("gateway nao subiu"));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(Deno as any).serve = (f: any) => {
  gateway = f;
  return { finished: Promise.resolve(), shutdown: () => Promise.resolve() };
};
await import("./index.ts");
await import("../lalamove-gateway/index.ts");
for (let i = 0; i < 50 && !porta; i++) await new Promise((r) => setTimeout(r, 20));

const TOKEN: Record<string, string | null> = {
  "visitante": null,
  "chave publica do site": ANON,
  "conta sem papel": jwt({ sub: "sem_papel", role: "authenticated" }),
  "leitor": jwt({ sub: "viewer", role: "authenticated" }),
  "operador": jwt({ sub: "operator", role: "authenticated" }),
  "gerente": jwt({ sub: "manager", role: "authenticated" }),
  "administrador": jwt({ sub: "admin", role: "authenticated" }),
  "servico": SERVICO,
};
const cabecalhos = (quem: string) => ({ "Content-Type": "application/json", ...(TOKEN[quem] ? { Authorization: `Bearer ${TOKEN[quem]}` } : {}) });

async function uapi(quem: string, corpo: Record<string, unknown>) {
  lalamove = [];
  fila = 0;
  const r = await fetch(`http://127.0.0.1:${porta}/lalamove-uapi`, { method: "POST", headers: cabecalhos(quem), body: JSON.stringify(corpo) });
  return { status: r.status, texto: await r.text(), chamadas: lalamove.length, fila };
}
async function peloGateway(quem: string, action: string, target = "unified") {
  adiante = [];
  const r = await gateway(new Request(`${URL_}/functions/v1/lalamove-gateway`, { method: "POST", headers: cabecalhos(quem), body: JSON.stringify({ target, action, body: {} }) }));
  await r.text();
  return { status: r.status, chamadas: adiante.length };
}

const opcoes = { sanitizeOps: false, sanitizeResources: false };
const QUEM = Object.keys(TOKEN);
/** status esperado para: visitante, chave publica, sem papel, leitor, operador, gerente, administrador, servico. `ok` = passou da checagem. */
type Linha = (number | "ok")[];
const NEGA_ATE = (primeiro: number): Linha => QUEM.map((_, i) => i < 2 ? 401 : i < primeiro ? 403 : "ok");

for (
  const [corpo, espera] of [
    [{ action: "status" }, NEGA_ATE(3)],
    [{ action: "list-orders" }, NEGA_ATE(4)],
    [{ action: "wallet-balance" }, NEGA_ATE(4)],
    [{ action: "wallet-transactions" }, NEGA_ATE(4)],
    [{ action: "download-receipt", order_uuid: "123" }, NEGA_ATE(4)],
    [{ action: "favorite-driver", driver_fid: "123", driver_action: "add" }, NEGA_ATE(5)],
    [{ action: "block-driver", driver_fid: "123", driver_action: "block" }, NEGA_ATE(5)],
    [{ action: "exchange-coupon", code: "ABC" }, NEGA_ATE(5)],
    [{ action: "bulk-import" }, NEGA_ATE(6)],
    [{ action: "refresh-token" }, NEGA_ATE(6)],
    [{ action: "v3-keys-status" }, NEGA_ATE(6)],
  ] as [Record<string, unknown>, Linha][]
) {
  Deno.test({ name: `lalamove-uapi ${corpo.action}: cada um no seu acesso`, ...opcoes, fn: async () => {
    for (const [i, quem] of QUEM.entries()) {
      const r = await uapi(quem, corpo);
      if (espera[i] === "ok") assert(![401, 403].includes(r.status), `${quem}: ${r.status} ${r.texto.slice(0, 120)}`);
      else {
        assertEquals(r.status, espera[i], `${quem}: ${r.texto.slice(0, 120)}`);
        assertEquals([r.chamadas, r.fila], [0, 0], `${quem}: a recusa chegou a Lalamove ou a fila`);
      }
    }
  } });
}

Deno.test({ name: "abaixo de gerente a resposta sai sem telefone", ...opcoes, fn: async () => {
  for (const [quem, ve] of [["operador", false], ["gerente", true], ["administrador", true]] as const) {
    const r = await uapi(quem, { action: "list-orders" });
    assertEquals(r.status, 200, r.texto.slice(0, 200));
    assertEquals(r.texto.includes(TELEFONE), ve, quem);
  }
  assertEquals(ocultarTelefones({ a: [{ phone_no: 41987654321, nome: "x" }], n: null }), { a: [{ phone_no: "***RESTRITO***", nome: "x" }], n: null });
} });

Deno.test({ name: "a tela das chaves v3 recebe resposta, sem a chave inteira", ...opcoes, fn: async () => {
  const r = await uapi("administrador", { action: "v3-keys-status" });
  assertEquals([r.status, r.chamadas], [200, 0], r.texto.slice(0, 200));
  assertEquals(typeof JSON.parse(r.texto).configured, "boolean");
} });

Deno.test({ name: "acao desconhecida e recusada, inclusive nome herdado de objeto", ...opcoes, fn: async () => {
  for (const acao of ["nao-existe", "toString", "__proto__", ""]) {
    assertEquals(papeisDaAcao(acao), null, acao);
    const r = await uapi("administrador", { action: acao });
    assert(r.status >= 400 && r.status < 500 && r.chamadas === 0, `${acao}: ${r.status}`);
    assertEquals((await peloGateway("administrador", acao || "nada")).chamadas, 0, acao);
  }
} });

Deno.test("toda acao do contrato esta na tabela de papeis", () => {
  // O contrato do zod nao expoe o formato das opcoes no tipo: le a forma real e desmonta.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const opcoesDoContrato = ((getSchema("lalamove-uapi", "v1") as any).options ?? []) as any[];
  const acoes = opcoesDoContrato.map((o) => o.shape?.action?.value ?? o._def?.shape?.()?.action?._def?.value).filter(Boolean);
  assert(acoes.length > 10, `li ${acoes.length} acoes`);
  assertEquals(acoes.filter((a) => !Object.hasOwn(PAPEIS_POR_ACAO, a)), []);
});

for (
  const [acao, espera] of [
    ["status", NEGA_ATE(3)],
    ["cities", NEGA_ATE(3)],
    ["wallet", NEGA_ATE(4)],
    ["wallet_flow_list", NEGA_ATE(5)],
    ["order_get", NEGA_ATE(5)],
    ["order_cancel", NEGA_ATE(5)],
    ["refresh_token", NEGA_ATE(6)],
  ] as [string, Linha][]
) {
  Deno.test({ name: `lalamove-gateway ${acao}: cada um no seu acesso`, ...opcoes, fn: async () => {
    // A chave de servico nao e pessoa: o gateway so atende tela.
    for (const [i, quem] of QUEM.slice(0, 7).entries()) {
      const r = await peloGateway(quem, acao);
      if (espera[i] === "ok") assertEquals([r.status, r.chamadas], [200, 1], quem);
      else assertEquals([r.status, r.chamadas], [espera[i], 0], quem);
    }
  } });
}

Deno.test("o gateway nao tem acao sem papel", () => {
  assert(Object.values(PAPEIS_DO_GATEWAY).every((p) => p.length > 0));
});
