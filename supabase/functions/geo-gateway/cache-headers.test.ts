import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { cacheHeaders, CACHE_TTL_S, resolveTtl } from "./metering.ts";

// Etapa 107: a imagem estática é cacheada 7 dias no servidor (`geo_cache`); a resposta
// HTTP precisa dizer o mesmo, senão o consumidor direto (relatório, preview, WhatsApp)
// pede de novo a cada abertura.

Deno.test("static responde com Cache-Control igual ao TTL do cache", () => {
  const ttl = resolveTtl("mapbox", "static");
  assertEquals(ttl, CACHE_TTL_S.mapbox.static);
  assertEquals(cacheHeaders(ttl), { "Cache-Control": "private, max-age=604800" });
});

Deno.test("resposta privada: mapa do tenant nao vai para CDN compartilhado", () => {
  const valor = cacheHeaders(600)["Cache-Control"];
  assertEquals(valor.startsWith("private"), true);
  assertEquals(valor.includes("public"), false);
});

Deno.test("funcao sem TTL nao recebe Cache-Control", () => {
  // `mapbox.geocode` é temporário por contrato: TTL 0 e nenhum cabeçalho de cache.
  assertEquals(resolveTtl("mapbox", "geocode"), 0);
  assertEquals(cacheHeaders(0), {});
  assertEquals(cacheHeaders(-1), {});
  assertEquals(cacheHeaders(Number.NaN), {});
});
