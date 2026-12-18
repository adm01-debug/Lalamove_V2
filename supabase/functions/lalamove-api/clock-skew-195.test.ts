/**
 * Item 195 - diagnostico de clock skew no HMAC v3 da Lalamove.
 * In-memory, sem rede. Roda no job contract-tests do CI.
 */
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  CLOCK_SKEW_LIMITE_MS,
  descreverClockSkew,
  medirClockSkew,
} from "./clockSkew.ts";

const AGORA = Date.parse("Tue, 19 Jan 2027 12:00:00 GMT");
const DATA_OK = "Tue, 19 Jan 2027 12:00:00 GMT";

Deno.test("relogio dentro de 30 s nao alerta", () => {
  const r = medirClockSkew(DATA_OK, AGORA + 10_000);
  assert(r !== null);
  assertEquals(r!.skewMs, 10_000);
  assertEquals(r!.direcao, "adiantado");
  assertEquals(r!.acimaDoLimite, false);
});

Deno.test("exatamente 30 s ainda nao alerta (limite e acima de 30 s)", () => {
  const r = medirClockSkew(DATA_OK, AGORA + CLOCK_SKEW_LIMITE_MS);
  assertEquals(r!.acimaDoLimite, false);
});

Deno.test("relogio local adiantado em mais de 30 s alerta", () => {
  const r = medirClockSkew(DATA_OK, AGORA + 45_000);
  assertEquals(r!.acimaDoLimite, true);
  assertEquals(r!.direcao, "adiantado");
  const texto = descreverClockSkew(r!);
  assert(texto.includes("45 s adiantado"));
  assert(/NTP/.test(texto));
});

Deno.test("relogio local atrasado em mais de 30 s alerta", () => {
  const r = medirClockSkew(DATA_OK, AGORA - 61_000);
  assertEquals(r!.acimaDoLimite, true);
  assertEquals(r!.direcao, "atrasado");
  assert(descreverClockSkew(r!).includes("61 s atrasado"));
});

Deno.test("header Date ausente ou invalido nao gera diagnostico", () => {
  assertEquals(medirClockSkew(null, AGORA), null);
  assertEquals(medirClockSkew(undefined, AGORA), null);
  assertEquals(medirClockSkew("", AGORA), null);
  assertEquals(medirClockSkew("nao-e-data", AGORA), null);
});

// Guarda de fonte: a edge precisa medir o skew no ramo de credencial recusada
// e entregar o diagnostico ao alerta, senao o item volta a ficar so no runbook.
Deno.test("lalamove-api mede o skew e leva para o alerta", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  assert(src.includes("from './clockSkew.ts'"), "index.ts precisa importar clockSkew.ts");
  assert(src.includes("medirClockSkew(response.headers.get('date'), Date.now())"), "medir o Date da resposta recusada");
  assert(src.includes("clockSkew,"), "passar o diagnostico para raiseAuthFailureAlert");
  assert(src.includes("LALAMOVE_CLOCK_SKEW"), "o alerta precisa do subtipo de clock skew");
  assert(src.includes("lalamove_clock_skew:lalamove-api"), "dedup proprio para nao mascarar falha de chave");
});
