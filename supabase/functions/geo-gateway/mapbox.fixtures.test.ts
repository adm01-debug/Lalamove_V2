// Item 241: respostas do Mapbox gravadas como fixture (busca, rota, matriz,
// mapa estatico) e reproduzidas no teste. Se o Mapbox mudar o formato de um
// campo que o provider le, este teste quebra antes da tela de mapa quebrar.
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { MapboxProvider } from "./providers/mapbox.ts";

const FIXTURES = new URL("./providers/__fixtures__/mapbox/", import.meta.url);
const suggestJson = await Deno.readTextFile(
  new URL("searchbox-suggest.json", FIXTURES),
);
const retrieveJson = await Deno.readTextFile(
  new URL("searchbox-retrieve.json", FIXTURES),
);
const routeJson = await Deno.readTextFile(
  new URL("directions-route.json", FIXTURES),
);
const matrixJson = await Deno.readTextFile(
  new URL("directions-matrix.json", FIXTURES),
);
const staticPng = await Deno.readFile(new URL("static-map.png", FIXTURES));

function replayFetch() {
  const fn = ((input: string | URL | Request) => {
    const url = String(input);
    if (url.includes("/search/searchbox/v1/suggest")) {
      return Promise.resolve(new Response(suggestJson, { status: 200 }));
    }
    if (url.includes("/search/searchbox/v1/retrieve")) {
      return Promise.resolve(new Response(retrieveJson, { status: 200 }));
    }
    if (url.includes("/directions/v5/mapbox/")) {
      return Promise.resolve(new Response(routeJson, { status: 200 }));
    }
    if (url.includes("/directions-matrix/v1/mapbox/")) {
      return Promise.resolve(new Response(matrixJson, { status: 200 }));
    }
    if (url.includes("/styles/v1/mapbox/")) {
      return Promise.resolve(
        new Response(staticPng, {
          status: 200,
          headers: { "Content-Type": "image/png" },
        }),
      );
    }
    return Promise.reject(new Error(`URL inesperada na fixture: ${url}`));
  }) as typeof fetch;
  return fn;
}

Deno.test("241: busca (suggest + retrieve) reproduz a fixture do Mapbox", async () => {
  const p = new MapboxProvider({ token: "pk.fixture", fetch: replayFetch() });
  const s = await p.autocomplete({
    input: "Rua XV de Novembro",
    session_token: "11111111-1111-4111-8111-111111111111",
    bias: { lat: -25.4296, lng: -49.2716 },
  });
  const first = s.data[0];
  assertEquals(first.id, "mapbox:dXJuOm1ieGFkcjoxMjM");
  assertEquals(first.main_text, "Rua XV de Novembro");
  assert(first.secondary_text.includes("Curitiba"), first.secondary_text);
  assertEquals(s.sku, "searchbox_session");

  const d = await p.placeDetails({
    place_id: first.id,
    session_token: "11111111-1111-4111-8111-111111111111",
  });
  assertEquals(d.data.location, { lat: -25.4296, lng: -49.2716 });
  assertEquals(d.data.routable_point, { lat: -25.4297, lng: -49.2717 });
  assertEquals(d.data.precision, "exact");
  assertEquals(d.data.components.number, "100");
  assertEquals(d.data.components.city, "Curitiba");
  assertEquals(d.data.components.postal_code, "80020-310");
});

Deno.test("241: rota reproduz a fixture do Directions (polyline6, distancia, duracao, legs)", async () => {
  const p = new MapboxProvider({ token: "pk.fixture", fetch: replayFetch() });
  const r = await p.route({
    origin: { lat: -25.4296, lng: -49.2716 },
    waypoints: [{ lat: -25.435, lng: -49.26 }],
    destination: { lat: -25.4426, lng: -49.2385 },
  });
  assertEquals(r.sku, "directions");
  assertEquals(r.data.distance_m, 4124);
  assertEquals(r.data.duration_s, 612);
  assertEquals(r.data.duration_traffic_s, 612);
  assertEquals(r.data.profile, "driving-traffic");
  assertEquals(r.data.legs, [
    { distance_m: 2100, duration_s: 301 },
    { distance_m: 2024, duration_s: 312 },
  ]);
  assertEquals(r.data.polyline.length, 3);
  assertEquals(Math.round(r.data.polyline[0].lat * 1e4), -254296);
  assertEquals(Math.round(r.data.polyline[2].lng * 1e4), -492385);
});

Deno.test("241: matriz reproduz a fixture (null preservado, arredondamento e elementos)", async () => {
  const p = new MapboxProvider({ token: "pk.fixture", fetch: replayFetch() });
  const r = await p.matrix({
    origins: [{ lat: -25.4296, lng: -49.2716 }, {
      lat: -25.4426,
      lng: -49.2385,
    }],
    destinations: [{ lat: -25.4296, lng: -49.2716 }, {
      lat: -25.435,
      lng: -49.26,
    }],
  });
  assertEquals(r.data.durations_s, [[612, 845], [null, 541]]);
  assertEquals(r.data.distances_m, [[4124, 6100], [null, 3625]]);
  assertEquals(r.units, 4);
  assertEquals(r.data.provider, "mapbox");
  assertEquals(r.data.profile, "driving-traffic");
});

Deno.test("241: mapa estatico reproduz o PNG da fixture como data URL", async () => {
  const p = new MapboxProvider({ token: "pk.fixture", fetch: replayFetch() });
  const r = await p.staticMap({
    width: 640,
    height: 320,
    center: { lat: -25.4296, lng: -49.2716 },
    zoom: 14,
  });
  assertEquals(r.sku, "static_image");
  assertEquals(r.data.width, 640);
  assertEquals(r.data.height, 320);
  assert(
    r.data.image.startsWith("data:image/png;base64,iVBORw0KGgo"),
    r.data.image.slice(0, 40),
  );
  assertEquals(atob(r.data.image.split(",")[1]).length, staticPng.length);
});
