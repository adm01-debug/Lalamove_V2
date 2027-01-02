/**
 * Quem pode usar o `geo-gateway`, com a funcao inteira em memoria: Supabase e provedores de mapa simulados, nenhuma
 * chamada sai da maquina. Recusa nao pode chegar a um provedor pago.
 */
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

const URL_ = "https://projeto.supabase.co";
const b64 = (v: unknown) => btoa(JSON.stringify(v)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
const jwt = (corpo: Record<string, unknown>) =>
  `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ exp: Math.floor(Date.now() / 1000) + 3600, ...corpo })}.assinatura`;
const ANON = jwt({ role: "anon", ref: "projeto" });
const SERVICO = jwt({ role: "service_role", ref: "projeto" });
Deno.env.set("SUPABASE_URL", URL_);
Deno.env.set("SUPABASE_ANON_KEY", ANON);
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", SERVICO);
Deno.env.set("MAPBOX_ACCESS_TOKEN", "pk.teste");
Deno.env.delete("GOOGLE_MAPS_API_KEY");

const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });
let provedor = 0;
let gravacoes = 0;
globalThis.fetch = ((entrada: RequestInfo | URL, init?: RequestInit) => {
  const url = String(entrada instanceof Request ? entrada.url : entrada);
  const cabecalho = new Headers(init?.headers ?? (entrada instanceof Request ? entrada.headers : undefined));
  if (/mapbox\.com|googleapis\.com/.test(url)) {
    provedor++;
    return Promise.resolve(json({ type: "FeatureCollection", features: [] }));
  }
  if (url.includes("/auth/v1/user")) {
    const corpo = JSON.parse(atob((cabecalho.get("Authorization") ?? "").split(".")[1]?.replaceAll("-", "+").replaceAll("_", "/") || btoa("{}")));
    return Promise.resolve(corpo.sub ? json({ id: corpo.sub, aud: "authenticated", app_metadata: {}, user_metadata: {} }) : json({ message: "missing sub claim" }, 403));
  }
  if (url.includes("/rest/v1/user_roles")) {
    const papel = /user_id=eq\.([a-z_]+)/.exec(url)?.[1]?.split("_x")[0];
    return Promise.resolve(json(papel && papel !== "sem_papel" ? [{ role: papel, expires_at: null }] : []));
  }
  if (url.includes("/rest/v1/geo_settings")) return Promise.resolve(json([{ function: "geocode", provider: "mapbox", fallback_provider: null, config: {} }]));
  // Consumo de mapa. A contagem de uso do contrato e a leitura do orcamento nao custam nada.
  if (/geo_usage/.test(url) && (init?.method ?? "GET") !== "GET") gravacoes++;
  return Promise.resolve(json([]));
}) as unknown as typeof fetch;

let mapa: (req: Request) => Promise<Response> = () => Promise.reject(new Error("a funcao nao subiu"));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(Deno as any).serve = (
  a: unknown,
  b: unknown,
) => {
  mapa = typeof a === "function" ? a as typeof mapa : b as typeof mapa;
  return { finished: Promise.resolve(), shutdown: () => Promise.resolve() };
};
await import("./index.ts");

async function pedir(token: string | null, corpo: Record<string, unknown>) {
  provedor = 0;
  gravacoes = 0;
  const r = await mapa(new Request(`${URL_}/functions/v1/geo-gateway`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(corpo),
  }));
  return { status: r.status, texto: await r.text(), provedor, gravacoes };
}
const pessoa = (papel: string) => jwt({ sub: papel, role: "authenticated" });
const opcoes = { sanitizeOps: false, sanitizeResources: false };
const GEOCODE = { action: "geocode", address: "Rua Teste, 100", country: "br", limit: 1 };

Deno.test({ name: "visitante, chave publica e conta sem papel sao recusados antes do provedor pago", ...opcoes, fn: async () => {
  for (const [quem, token, status] of [["visitante", null, 401], ["chave publica", ANON, 401], ["conta sem papel", pessoa("sem_papel"), 403]] as const) {
    for (const corpo of [GEOCODE, { action: "count-map-load", provider: "mapbox" }]) {
      const r = await pedir(token, corpo);
      assertEquals([r.status, r.provedor, r.gravacoes], [status, 0, 0], `${quem} ${corpo.action}: ${r.texto.slice(0, 120)}`);
    }
  }
} });

Deno.test({ name: "os quatro papeis e a chamada interna seguem usando o mapa", ...opcoes, fn: async () => {
  for (const token of [pessoa("viewer"), pessoa("operator"), pessoa("manager"), pessoa("admin"), SERVICO]) {
    const r = await pedir(token, GEOCODE);
    assert(![401, 403].includes(r.status), `${r.status} ${r.texto.slice(0, 120)}`);
    assert(r.provedor > 0, `nao chegou ao provedor: ${r.status} ${r.texto.slice(0, 160)}`);
  }
} });

Deno.test({ name: "o limite por minuto e de cada pessoa", ...opcoes, fn: async () => {
  const uma = pessoa("operator_xuma"), outra = pessoa("operator_xoutra");
  let recusadas = 0;
  for (let i = 0; i < 45; i++) if ((await pedir(uma, { ...GEOCODE, address: `Rua ${i}, 1` })).status === 429) recusadas++;
  assert(recusadas > 0, "ninguem foi limitado");
  assert((await pedir(outra, GEOCODE)).status !== 429, "o limite de uma pessoa parou outra");
} });

Deno.test({ name: "a situacao dos provedores continua so para gerente e administrador", ...opcoes, fn: async () => {
  for (const [papel, passa] of [["viewer", false], ["operator", false], ["manager", true], ["admin", true]] as const) {
    assertEquals((await pedir(pessoa(papel), { action: "provider-status" })).status === 200, passa, papel);
  }
} });
