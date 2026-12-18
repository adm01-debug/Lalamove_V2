import { assertEquals, assertRejects } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { mergeSettings, ProviderResolver, ResolveError } from "./resolver.ts";
import type { BudgetRow, GeoSettingRow, QuotaRow } from "./resolver.ts";

function make(opts: { settings: GeoSettingRow[]; budget?: BudgetRow[]; quota?: QuotaRow[]; configured?: string[] }) {
  return new ProviderResolver({
    loadSettings: () => Promise.resolve(opts.settings),
    loadBudget: () => Promise.resolve(opts.budget ?? []),
    loadQuota: () => Promise.resolve(opts.quota ?? []),
    isConfigured: (p) => (opts.configured ?? ["mapbox"]).includes(p),
    supports: (p, fn) => p === "mapbox" ? true : fn !== "isochrone",
  });
}
const S = (fn: string, provider: string, fallback: string | null = null) => ({ function: fn, provider, fallback_provider: fallback, config: {} }) as GeoSettingRow;

Deno.test("primário configurado é escolhido; Google sem chave cai para fallback Mapbox", async () => {
  const r = make({ settings: [S("route", "mapbox"), S("geocode", "google", "mapbox")] });
  assertEquals((await r.resolve("route")).provider, "mapbox");
  const g = await r.resolve("geocode");
  assertEquals(g.provider, "mapbox"); assertEquals(g.reason, "fallback");
});

Deno.test("orçamento estourado: fallback usável assume; sem fallback → 429", async () => {
  const blocked = { provider: "mapbox", spent_usd: 60, limit_usd: 50, pct: 120, blocked: true, warn: true } as BudgetRow;
  const r = make({ settings: [S("route", "mapbox", "google"), S("matrix", "mapbox")], budget: [blocked], configured: ["mapbox", "google"] });
  const ok = await r.resolve("route");
  assertEquals(ok.provider, "google"); assertEquals(ok.reason, "fallback");
  const e = await assertRejects(() => r.resolve("matrix"), ResolveError);
  assertEquals(e.status, 429);
});

Deno.test("off → 503 com mensagem clara; fallback cobre função que o primário não tem", async () => {
  const r = make({ settings: [S("snap", "off"), S("isochrone", "google", "mapbox")], configured: ["mapbox", "google"] });
  const e = await assertRejects(() => r.resolve("snap"), ResolveError);
  assertEquals(e.status, 503);
  assertEquals((await r.resolve("isochrone")).provider, "mapbox");
});

Deno.test("auto: escolhe quem tem cota grátis; empate → mapbox; sem cota → o primeiro usável", async () => {
  const quota: QuotaRow[] = [
    { provider: "mapbox", sku: "directions", free_quota_month: 100000, used: 100000 },
    { provider: "google", sku: "routes_compute_routes", free_quota_month: 10000, used: 10 },
  ];
  const r = make({ settings: [S("route", "auto"), S("geocode", "auto")], quota, configured: ["mapbox", "google"] });
  const a = await r.resolve("route");
  assertEquals(a.provider, "google"); assertEquals(a.reason, "primary:auto:free-quota");
  const b = await r.resolve("geocode"); // sem linhas de quota → Infinity para ambos → mapbox
  assertEquals(b.provider, "mapbox");
});

Deno.test("forced: usa o provedor pedido ou falha sem fallback", async () => {
  const r = make({ settings: [S("route", "mapbox")], configured: ["mapbox"] });
  assertEquals((await r.resolve("route", "mapbox")).reason, "forced");
  await assertRejects(() => r.resolve("route", "google"), ResolveError);
});

Deno.test("rateGuard: bloqueia acima do limite no mesmo minuto e libera no próximo", () => {
  let t = 0;
  const r = new ProviderResolver({
    loadSettings: () => Promise.resolve([]), loadBudget: () => Promise.resolve([]), loadQuota: () => Promise.resolve([]),
    isConfigured: () => true, supports: () => true, now: () => t,
  });
  for (let i = 0; i < 30; i++) assertEquals(r.rateGuard("mapbox", "matrix:driving-traffic", 30), true);
  assertEquals(r.rateGuard("mapbox", "matrix:driving-traffic", 30), false);
  t = 61_000;
  assertEquals(r.rateGuard("mapbox", "matrix:driving-traffic", 30), true);
});

Deno.test("mergeSettings: funcao sem linha em geo_settings usa o default e nao vira off", () => {
  // Regressao: isochrone/optimization/tilequery nao tem seed em geo_settings. Sem o
  // merge com os defaults o resolver devolve `off` e essas acoes respondem 503.
  const dbRows: GeoSettingRow[] = [{ function: "route", provider: "mapbox", fallback_provider: "google", config: {} }];
  const defaults: GeoSettingRow[] = [
    { function: "route", provider: "mapbox", fallback_provider: "mapbox", config: {} },
    { function: "isochrone", provider: "mapbox", fallback_provider: "google", config: {} },
  ];
  const merged = mergeSettings(dbRows, defaults);

  assertEquals(merged.find((r) => r.function === "isochrone")?.provider, "mapbox");
  // a linha do banco continua com prioridade sobre o default
  assertEquals(merged.find((r) => r.function === "route")?.fallback_provider, "google");
  assertEquals(merged.length, 2);
});

Deno.test("failoverFor: usa o fallback declarado, ignora o primário e exige usável", async () => {
  const r = make({ settings: [S("route", "mapbox", "google"), S("geocode", "mapbox")], configured: ["mapbox", "google"] });
  assertEquals(await r.failoverFor("route", "mapbox"), "google");
  assertEquals(await r.failoverFor("geocode", "mapbox"), "google");
});

// MB-096: hoje a producao tem `fallback_provider = 'mapbox'` nas funcoes cujo primario
// tambem e `mapbox` - configuracao sem efeito. O failover de runtime nao depende dela:
// `failoverFor` descarta o candidato igual ao primario e recorre ao outro provedor do par.
// Sem este teste, a auditoria lia a config e concluia que nao havia queda para o Google.
Deno.test("failoverFor: fallback_provider igual ao primario cai para o outro provedor do par", async () => {
  const r = make({ settings: [S("geocode", "mapbox", "mapbox")], configured: ["mapbox", "google"] });
  assertEquals(await r.failoverFor("geocode", "mapbox"), "google");
});

Deno.test("failoverFor: sem alternativa configurada devolve null (erro original sobe)", async () => {
  const r = make({ settings: [S("route", "mapbox", "google")], configured: ["mapbox"] });
  assertEquals(await r.failoverFor("route", "mapbox"), null);
});

Deno.test("failoverFor: alternativa com orçamento estourado não é usada", async () => {
  const blocked = { provider: "google", spent_usd: 60, limit_usd: 50, pct: 120, blocked: true, warn: true } as BudgetRow;
  const r = make({ settings: [S("route", "mapbox", "google")], budget: [blocked], configured: ["mapbox", "google"] });
  assertEquals(await r.failoverFor("route", "mapbox"), null);
});

Deno.test("failoverFor: função sem suporte no Google (isochrone) não aceita o Google", async () => {
  const r = make({ settings: [S("isochrone", "mapbox", "google")], configured: ["mapbox", "google"] });
  assertEquals(await r.failoverFor("isochrone", "mapbox"), null);
});

Deno.test("waitForCapacity (etapa 76): espera a virada da janela em vez de recusar", async () => {
  let t = 0;
  const r = new ProviderResolver({
    loadSettings: () => Promise.resolve([]), loadBudget: () => Promise.resolve([]), loadQuota: () => Promise.resolve([]),
    isConfigured: () => true, supports: () => true, now: () => t,
  });
  // Enche o bucket do minuto corrente.
  for (let i = 0; i < 2; i++) assertEquals(r.rateGuard("mapbox", "geocoding", 2), true);
  assertEquals(r.rateGuard("mapbox", "geocoding", 2), false);

  // maxWaitMs = 0 → não espera, devolve false (mantém o 429 como fallback).
  assertEquals(await r.waitForCapacity("mapbox", "geocoding", 2, 0), false);

  // Espera curta: nenhuma virada de janela (o relógio fake não avança) → false.
  assertEquals(await r.waitForCapacity("mapbox", "geocoding", 2, 50), false);

  // Virada da janela → libera sem consumir token.
  t = 61_000;
  assertEquals(await r.waitForCapacity("mapbox", "geocoding", 2, 0), true);
});

Deno.test("waitForCapacity: bucket com folga libera imediatamente", async () => {
  const r = new ProviderResolver({
    loadSettings: () => Promise.resolve([]), loadBudget: () => Promise.resolve([]), loadQuota: () => Promise.resolve([]),
    isConfigured: () => true, supports: () => true, now: () => 0,
  });
  assertEquals(await r.waitForCapacity("mapbox", "directions", 300), true);
});

Deno.test("rateGuard com consume: lote de 50 gasta 50 slots (geocoding tem 1000/min), não 1", () => {
  let t = 0;
  const r = new ProviderResolver({
    loadSettings: () => Promise.resolve([]), loadBudget: () => Promise.resolve([]), loadQuota: () => Promise.resolve([]),
    isConfigured: () => true, supports: () => true, now: () => t,
  });
  // 19 lotes de 50 = 950 slots; o 20º (1000) ainda cabe
  for (let i = 0; i < 19; i++) assertEquals(r.rateGuard("mapbox", "geocoding", 1000, 50), true);
  assertEquals(r.rateGuard("mapbox", "geocoding", 1000, 50), true);
  // 1000/1000 consumidos: o próximo lote é recusado inteiro, sem consumo parcial
  assertEquals(r.rateGuard("mapbox", "geocoding", 1000, 50), false);
  assertEquals(r.rateGuard("mapbox", "geocoding", 1000, 1), false);
  t = 61_000;
  assertEquals(r.rateGuard("mapbox", "geocoding", 1000, 50), true);
});

Deno.test("rateGuard com consume: lote maior que o limite inteiro é recusado de imediato", () => {
  const r = new ProviderResolver({
    loadSettings: () => Promise.resolve([]), loadBudget: () => Promise.resolve([]), loadQuota: () => Promise.resolve([]),
    isConfigured: () => true, supports: () => true, now: () => 0,
  });
  assertEquals(r.rateGuard("mapbox", "geocoding", 1000, 1500), false);
  // e não deixa o bucket corrompido: a próxima chamada normal passa
  assertEquals(r.rateGuard("mapbox", "geocoding", 1000), true);
});