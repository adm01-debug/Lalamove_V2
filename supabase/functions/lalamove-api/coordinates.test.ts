import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { persistOrderCoordinates, stopsCoords } from "./coordinates.ts";

// Formato real devolvido pela Lalamove v3: lat/lng como STRING.
const stop = (lat: string, lng: string, stopId = "s1", address = "Rua A, 1") => ({
  stopId, address, coordinates: { lat, lng },
});

Deno.test("stopsCoords converte as coordenadas string da Lalamove em numero", () => {
  const [c] = stopsCoords([stop("-23.550520", "-46.633308")]);
  assertEquals(c.lat, -23.55052);
  assertEquals(c.lng, -46.633308);
  assertEquals(c.stopId, "s1");
  assertEquals(c.address, "Rua A, 1");
});

Deno.test("stopsCoords preserva a ordem das paradas (indice = stop_index)", () => {
  const coords = stopsCoords([stop("-23.5", "-46.6"), stop("-23.6", "-46.7", "s2")]);
  assertEquals(coords.map((c) => c.lat), [-23.5, -23.6]);
});

Deno.test("stopsCoords anula 0,0 — placeholder que a Lalamove rejeita", () => {
  const [c] = stopsCoords([stop("0", "0")]);
  assertEquals(c.lat, null);
  assertEquals(c.lng, null);
});

Deno.test("stopsCoords anula coordenada invalida em vez de gravar NaN", () => {
  const [c] = stopsCoords([stop("abc", "-46.6")]);
  assertEquals(c.lat, null);
});

Deno.test("stopsCoords tolera parada sem coordinates (nao quebra o pedido)", () => {
  const [c] = stopsCoords([{ stopId: "s1", address: "Rua A" }]);
  assertEquals(c.lat, null);
  assertEquals(c.lng, null);
});

Deno.test("stopsCoords devolve lista vazia para undefined", () => {
  assertEquals(stopsCoords(undefined), []);
});

// ── Etapa 36: place_id do provedor não pode ser sobrescrito pelo id da parada ──

function fakeSupabase(erroUpsert: { message: string } | null = null) {
  const updates: Array<Record<string, unknown>> = [];
  const upserts: Array<Array<Record<string, unknown>>> = [];
  const client = {
    from(table: string) {
      return {
        update(patch: Record<string, unknown>) {
          updates.push(patch);
          return { eq: () => Promise.resolve({ error: null }) };
        },
        upsert(rows: Array<Record<string, unknown>>) {
          upserts.push(rows);
          return Promise.resolve({ error: erroUpsert });
        },
      };
    },
  };
  return { client, updates, upserts };
}

Deno.test("persistOrderCoordinates mantem o place_id resolvido no formulario", async () => {
  const { client, updates } = fakeSupabase();
  await persistOrderCoordinates(
    client,
    "00000000-0000-0000-0000-000000000001",
    [stop("-25.43", "-49.27", "s1"), stop("-23.55", "-46.63", "s2")],
    { pickupPlaceId: "google:ChIJ123", deliveryPlaceId: "mapbox:dXJuOm1ie" },
  );
  assertEquals(updates[0].pickup_place_id, "google:ChIJ123");
  assertEquals(updates[0].delivery_place_id, "mapbox:dXJuOm1ie");
});

Deno.test("persistOrderCoordinates usa lalamove:<stopId> quando nao ha place_id do provedor", async () => {
  const { client, updates } = fakeSupabase();
  await persistOrderCoordinates(client, "id", [stop("-25.43", "-49.27", "s1"), stop("-23.55", "-46.63", "s2")]);
  assertEquals(updates[0].pickup_place_id, "lalamove:s1");
  assertEquals(updates[0].delivery_place_id, "lalamove:s2");
});

Deno.test("persistOrderCoordinates grava lat/lng e a linha de lalamove_stops com place_id", async () => {
  const { client, updates, upserts } = fakeSupabase();
  await persistOrderCoordinates(client, "id", [stop("-25.43", "-49.27", "s1"), stop("-23.55", "-46.63", "s2")]);
  assertEquals(updates[0].pickup_latitude, -25.43);
  assertEquals(upserts[0].length, 2);
  assertEquals(upserts[0][1].place_id, "lalamove:s2");
  assertEquals(upserts[0][1].stop_index, 1);
});

Deno.test("persistOrderCoordinates nao sobrescreve o provedor do autocomplete para 'lalamove'", async () => {
  const { client, updates } = fakeSupabase();
  await persistOrderCoordinates(client, "id", [stop("-25.43", "-49.27", "s1"), stop("-23.55", "-46.63", "s2")], {
    pickupGeocodeProvider: "google",
    pickupGeocodePrecision: "ROOFTOP",
    deliveryGeocodeProvider: "mapbox",
    deliveryGeocodePrecision: "high",
  });
  // geocode_provider/precision sao colunas do PEDIDO (nao por parada), entao a
  // ultima escrita (entrega) prevalece — mesma semantica do fallback da etapa 37.
  assertEquals(updates[0].geocode_provider, "mapbox");
  assertEquals(updates[0].geocode_precision, "high");
  assertEquals(updates[0].pickup_place_id, "lalamove:s1");
});

Deno.test("persistOrderCoordinates mantem 'lalamove' como default sem override do autocomplete", async () => {
  const { client, updates } = fakeSupabase();
  await persistOrderCoordinates(client, "id", [stop("-25.43", "-49.27", "s1"), stop("-23.55", "-46.63", "s2")]);
  assertEquals(updates[0].geocode_provider, "lalamove");
  assertEquals(updates[0].geocode_precision, "LALAMOVE");
});

// Etapa 36: o trigger de entrega usa contact_name/contact_phone da parada como
// destinatario do alerta (geo_foundation.sql:484-485). Sem estes campos o alerta de
// aproximacao/chegada da entrega sai sem `to` e o WhatsApp falha calado.
Deno.test("stopsCoords extrai nome e telefone do contato da parada", () => {
  const [c] = stopsCoords([
    { stopId: "s2", address: "Rua B, 2", coordinates: { lat: "-23.6", lng: "-46.7" }, name: "Maria Silva", phone: "+5511999998888" },
  ]);
  assertEquals(c.name, "Maria Silva");
  assertEquals(c.phone, "+5511999998888");
});

Deno.test("stopsCoords normaliza contato ausente ou vazio para null", () => {
  const [vazio] = stopsCoords([{ stopId: "s1", address: "Rua A", name: "", phone: "" }]);
  assertEquals(vazio.name, null);
  assertEquals(vazio.phone, null);
  const [ausente] = stopsCoords([{ stopId: "s1", address: "Rua A" }]);
  assertEquals(ausente.name, null);
  assertEquals(ausente.phone, null);
});

// Etapa 031: o upsert de paradas era o unico efeito de persistOrderCoordinates cujo erro
// sumia num log. Em 2026 toda parada era recusada pela CHECK de pod_status e o pedido
// seguia contando como sincronizado. O retorno agora carrega o resultado.
Deno.test("persistOrderCoordinates devolve ok com quantas paradas gravou", async () => {
  const { client } = fakeSupabase();
  const r = await persistOrderCoordinates(client, "id", [
    stop("-25.43", "-49.27", "s1"),
    stop("-23.55", "-46.63", "s2"),
  ]);
  assertEquals(r, { ok: true, paradas: 2 });
});

Deno.test("persistOrderCoordinates devolve ok com 0 paradas quando nada tem coordenada", async () => {
  const { client, upserts } = fakeSupabase();
  const r = await persistOrderCoordinates(client, "id", [{ stopId: "s1", address: "Rua A" }]);
  assertEquals(r, { ok: true, paradas: 0 });
  assertEquals(upserts.length, 0);
});

Deno.test("persistOrderCoordinates devolve ok com 0 sem parada nenhuma", async () => {
  const { client } = fakeSupabase();
  assertEquals(await persistOrderCoordinates(client, "id", undefined), { ok: true, paradas: 0 });
});

// Reproduz a mensagem real do Postgres: era exatamente esta que ficava so no log.
Deno.test("falha do upsert de paradas NAO se perde: volta em ok:false com a causa", async () => {
  const erro = {
    message: 'new row for relation "lalamove_stops" violates check constraint "lalamove_stops_pod_status_valid"',
  };
  const { client } = fakeSupabase(erro);
  const r = await persistOrderCoordinates(client, "id", [stop("-25.43", "-49.27", "s1")]);
  assertEquals(r.ok, false);
  if (!r.ok) {
    assertEquals(r.erro, "lalamove_stops");
    assertEquals(r.mensagem, erro.message);
  }
});
