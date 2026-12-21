import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { sanitizeSpecialRequests } from "./specialRequests.ts";

Deno.test("item 252: extra que existe no catalogo mas nao vale para o veiculo e incompativel", () => {
  const r = sanitizeSpecialRequests("CAR", ["RETURN", "LOADING_1DRIVER1HELPER"]);
  assertEquals(r.clean, ["RETURN"]);
  assertEquals(r.incompatible, ["LOADING_1DRIVER1HELPER"]);
  assertEquals(r.dropped, ["LOADING_1DRIVER1HELPER"]);
});

Deno.test("item 252: codigo desconhecido (integracao antiga) continua dropado sem virar incompativel", () => {
  const r = sanitizeSpecialRequests("CAR", ["LEGACY_CODE_X", "RETURN"]);
  assertEquals(r.clean, ["RETURN"]);
  assertEquals(r.dropped, ["LEGACY_CODE_X"]);
  assertEquals(r.incompatible, []);
});

Deno.test("item 252: veiculo desconhecido retorna error e listas vazias", () => {
  const r = sanitizeSpecialRequests("FOGUETE", ["RETURN"]);
  assertEquals(r.error, 'serviceType "FOGUETE" não existe no catálogo Lalamove BR.');
  assertEquals(r.clean, []);
  assertEquals(r.incompatible, []);
});

Deno.test("item 252: todos os extras validos para VAN passam", () => {
  const extras = ["LOADING_1DRIVER1HELPER", "LOADING_1DRIVER_MAX030MIN", "WAITING_TIME_1"];
  const r = sanitizeSpecialRequests("VAN", extras);
  assertEquals(r.clean, extras);
  assertEquals(r.incompatible, []);
  assertEquals(r.dropped, []);
});
