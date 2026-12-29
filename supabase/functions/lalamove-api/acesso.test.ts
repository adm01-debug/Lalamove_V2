/**
 * Papel por acao na `lalamove-api`, com a funcao inteira em memoria: Supabase e Lalamove sao simulados, e nenhuma chamada
 * sai da maquina. Quem pode mais faz tudo o que pode menos; recusa nao chega a Lalamove.
 */
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { papeisDaAcao, PAPEIS_POR_ACAO } from "./acesso.ts";
import { TELEFONE_RESTRITO } from "../_shared/telefoneRestrito.ts";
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
Deno.env.set("LALAMOVE_API_KEY", "pk_teste");
Deno.env.set("LALAMOVE_API_SECRET", "sk_teste");
Deno.env.delete("LALAMOVE_BASE_URL");

const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });
const redeReal = globalThis.fetch;
let lalamove: { metodo: string; url: string; corpo: string }[] = [];

globalThis.fetch = (async (entrada: RequestInfo | URL, init?: RequestInit) => {
  const url = String(entrada instanceof Request ? entrada.url : entrada);
  if (url.startsWith("http://127.0.0.1")) return redeReal(entrada, init);
  if (url.includes("lalamove.com")) {
    lalamove.push({ metodo: init?.method ?? "GET", url, corpo: String(init?.body ?? "") });
    return json({
      data: {
        orderId: "344300000012",
        quotationId: "q1",
        status: "ON_GOING",
        driverId: "d1",
        stops: [
          { stopId: "s0", coordinates: { lat: "-23.55051991", lng: "-46.63330941" }, address: "Rua A", name: "Coleta", phone: `+55${TELEFONE}` },
          { stopId: "s1", coordinates: { lat: "-23.56051991", lng: "-46.64330941" }, address: "Rua B", name: "Entrega", phone: `+55${TELEFONE}` },
        ],
        phone: `+55${TELEFONE}`,
        priceBreakdown: { total: "48.90", currency: "BRL" },
      },
    });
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
  if (url.includes("/rest/v1/lalamove_stops") && (init?.method ?? "GET") === "GET") {
    return json([{ stop_index: 0, stop_id: "s0", contact_phone: `+55${TELEFONE}`, remarks: null }]);
  }
  return json([]);
}) as typeof fetch;

/** `serve` do std abre uma porta: aqui, uma livre qualquer. */
let porta = 0;
const escutar = Deno.listen;
// deno-lint-ignore no-explicit-any
(Deno as any).listen = (o: any) => {
  const l = escutar({ ...o, hostname: "127.0.0.1", port: 0 });
  porta = (l.addr as Deno.NetAddr).port;
  return l;
};
await import("./index.ts");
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

async function pedir(quem: string, corpo: Record<string, unknown>) {
  lalamove = [];
  const r = await fetch(`http://127.0.0.1:${porta}/lalamove-api`, { method: "POST", headers: cabecalhos(quem), body: JSON.stringify(corpo) });
  return { status: r.status, texto: await r.text(), chamadas: lalamove };
}

const opcoes = { sanitizeOps: false, sanitizeResources: false };
const QUEM = Object.keys(TOKEN);
const PARADAS = [
  { coordinates: { lat: "-23.55051991", lng: "-46.63330941" }, address: "Rua A" },
  { coordinates: { lat: "-23.56051991", lng: "-46.64330941" }, address: "Rua B" },
];
/** Primeiro de QUEM que passa: 3 leitor, 4 operador, 5 gerente, 6 administrador. */
const CASOS: [Record<string, unknown>, number][] = [
  [{ action: "cities" }, 3],
  [{ action: "get-order", orderId: "1" }, 3],
  [{ action: "fetch-order", orderId: "1" }, 3],
  [{ action: "user-info" }, 3],
  [{ action: "city-info" }, 3],
  [{ action: "get-driver", orderId: "1", driverId: "d1" }, 3],
  [{ action: "quotation", serviceType: "LALAGO", stops: PARADAS }, 4],
  [{ action: "comparar-cotacao", serviceType: "LALAGO", stops: PARADAS }, 4],
  [{ action: "order", quotationId: "q1", sender: { stopId: "s0", name: "A", phone: "+5511900000000" }, recipients: [{ stopId: "s1", name: "B", phone: "+5511900000000" }] }, 4],
  [{ action: "cancel", orderId: "1" }, 4],
  [{ action: "edit-order", orderId: "1", stops: PARADAS }, 4],
  [{ action: "corrida-solicitada", corridaId: "00000000-0000-4000-8000-000000000001", decisao: "devolver" }, 4],
  [{ action: "change-driver", orderId: "1", driverId: "d1", reason: "DRIVER_LATE" }, 5],
  [{ action: "priority-fee", orderId: "1", amount: 10 }, 5],
  [{ action: "fetch-orders-bulk", orderIds: ["1"] }, 5],
  [{ action: "sync" }, 5],
  [{ action: "set-webhook", url: "https://exemplo.com/w" }, 6],
  [{ action: "webhook-selftest", orderId: "E2E-SELFTEST-1" }, 6],
];

for (const [corpo, primeiro] of CASOS) {
  Deno.test({ name: `lalamove-api ${corpo.action}: cada um no seu acesso`, ...opcoes, fn: async () => {
    for (const [i, quem] of QUEM.entries()) {
      const r = await pedir(quem, corpo);
      if (i >= primeiro) assert(![401, 403].includes(r.status), `${quem}: ${r.status} ${r.texto.slice(0, 160)}`);
      else {
        assertEquals(r.status, i < 2 ? 401 : 403, `${quem}: ${r.texto.slice(0, 160)}`);
        assertEquals(r.chamadas.length, 0, `${quem}: a recusa chegou a Lalamove`);
      }
    }
  } });
}

Deno.test("os casos cobrem todas as acoes do contrato e da tabela", () => {
  const testadas = CASOS.map(([c]) => String(c.action)).sort();
  // deno-lint-ignore no-explicit-any
  const doContrato = ((getSchema("lalamove-api", "v1") as any)._def.schema.options ?? []) as any[];
  const acoes = doContrato.map((o) => o.shape?.action?.value ?? o._def?.shape?.()?.action?._def?.value).filter(Boolean).sort();
  assertEquals(testadas, Object.keys(PAPEIS_POR_ACAO).sort());
  assertEquals(acoes, testadas);
});

Deno.test("ninguem perdeu acesso, e o leitor so consulta", () => {
  // Papel unico que cada acao aceitava antes da tabela por hierarquia.
  const ANTES: Record<string, string> = {
    cities: "viewer", "get-order": "viewer", "fetch-order": "viewer", "user-info": "viewer", "city-info": "viewer", "get-driver": "viewer",
    quotation: "operator", "comparar-cotacao": "operator", order: "operator", cancel: "operator", "edit-order": "operator",
    "change-driver": "manager", "priority-fee": "manager", "fetch-orders-bulk": "manager", sync: "manager",
    "set-webhook": "admin", "webhook-selftest": "admin",
  };
  assertEquals(Object.keys(ANTES).sort(), Object.keys(PAPEIS_POR_ACAO).filter((a) => a !== "corrida-solicitada").sort());
  for (const [acao, papel] of Object.entries(ANTES)) {
    assert(PAPEIS_POR_ACAO[acao].includes(papel), acao);
    assertEquals(PAPEIS_POR_ACAO[acao].includes("viewer"), papel === "viewer", acao);
  }
  for (const acao of ["nao-existe", "toString", "__proto__", ""]) assertEquals(papeisDaAcao(acao), null, acao);
});

Deno.test({ name: "abaixo de gerente a resposta sai sem telefone, e o resto fica igual", ...opcoes, fn: async () => {
  for (const [quem, ve] of [["leitor", false], ["operador", false], ["gerente", true], ["administrador", true], ["servico", true]] as const) {
    for (const corpo of [{ action: "get-order", orderId: "1" }, { action: "get-driver", orderId: "1", driverId: "d1" }]) {
      const r = await pedir(quem, corpo);
      assertEquals(r.status, 200, r.texto.slice(0, 200));
      assertEquals(r.texto.includes(TELEFONE), ve, `${quem} ${corpo.action}`);
      assert(r.texto.includes("344300000012") && r.texto.includes("-23.55051991"), `${quem}: perdeu numero de pedido ou coordenada`);
    }
  }
} });

Deno.test({ name: "edicao com o telefone oculto manda a Lalamove o numero guardado", ...opcoes, fn: async () => {
  const r = await pedir("operador", { action: "edit-order", orderId: "1", stops: [{ ...PARADAS[0], stopId: "s0", stopIndex: 0, name: "A", phone: TELEFONE_RESTRITO }] });
  const enviado = r.chamadas.find((c) => c.metodo === "PATCH")?.corpo ?? "";
  assert(enviado.includes(TELEFONE) && !enviado.includes("RESTRITO"), `${r.status} ${r.texto.slice(0, 200)} ${enviado.slice(0, 200)}`);
  const sem = await pedir("operador", { action: "edit-order", orderId: "1", stops: [{ ...PARADAS[1], stopId: "s9", stopIndex: 9, name: "B", phone: TELEFONE_RESTRITO }] });
  assertEquals([sem.status, sem.chamadas.length], [422, 0], sem.texto.slice(0, 200));
} });
