// Item 858: /live-map, /heatmap e o mapa do dashboard abrem para viewer em
// App.tsx. Se a edge negar o token, a tela abre vazia e o usuario nao entende
// por que — a regra de papel das duas pontas tem de andar junta.
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

const fonte = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

function papeisDoMapa(): string[] {
  const m = fonte.match(/const MAP_ROLES = \[([^\]]+)\]/);
  if (!m) throw new Error("MAP_ROLES sumiu de get-mapbox-token");
  return [...m[1].matchAll(/"([a-z_]+)"/g)].map((x) => x[1]);
}

Deno.test("get-mapbox-token: viewer recebe token (rota dele em App.tsx)", () => {
  const papeis = papeisDoMapa();
  assertEquals(
    papeis.includes("viewer"),
    true,
    "viewer tem /live-map e /heatmap em App.tsx mas o token do mapa e negado para ele",
  );
});

Deno.test("get-mapbox-token: os papeis internos continuam valendo", () => {
  const papeis = papeisDoMapa();
  for (const papel of ["admin", "manager", "operator"]) {
    assertEquals(papeis.includes(papel), true, `papel ${papel} perdeu acesso ao mapa`);
  }
});