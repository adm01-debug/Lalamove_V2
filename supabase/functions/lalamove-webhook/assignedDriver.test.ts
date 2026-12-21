import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { dadosMotoristaDoEvento, veiculoDoEvento } from "./assignedDriver.ts";

Deno.test("item 552: tipo do veiculo vem do service_type do pedido, nao de MOTORCYCLE fixo", () => {
  assertEquals(veiculoDoEvento({}, { service_type: "VAN" }), "VAN");
  assertEquals(veiculoDoEvento({}, { service_type: "TRUCK330" }), "TRUCK");
  assertEquals(veiculoDoEvento({}, { service_type: "CAR" }), "CAR");
  assertEquals(veiculoDoEvento({}, { service_type: "LALAGO" }), "MOTORCYCLE");
});

Deno.test("item 552: sem service_type usa o vehicle_type ja gravado no pedido", () => {
  assertEquals(veiculoDoEvento({}, { vehicle_type: "VAN" }), "VAN");
  assertEquals(veiculoDoEvento({}, { vehicle_type: null }), null);
  assertEquals(veiculoDoEvento({}, null), null);
});

Deno.test("item 552: serviceType do proprio evento serve de fallback", () => {
  assertEquals(veiculoDoEvento({ serviceType: "UV_FIORINO" }, null), "CAR");
  assertEquals(dadosMotoristaDoEvento({ serviceType: "TRUCK3_5T" }, null).vehicleType, "TRUCK");
});

Deno.test("item 552: placa e foto vem do evento normalizado (driverPlate/driverPhoto)", () => {
  const d = dadosMotoristaDoEvento(
    { driverPlate: "ABC1D23", driverPhoto: "https://cdn.lalamove.com/foto.jpg", driverName: "Fulano" },
    { service_type: "VAN" },
  );
  assertEquals(d, {
    vehicleType: "VAN",
    plate: "ABC1D23",
    photoUrl: "https://cdn.lalamove.com/foto.jpg",
  });
});

Deno.test("item 552: placa/foto ausentes ou vazias viram null e nao apagam dado existente", () => {
  const d = dadosMotoristaDoEvento({ driverPlate: "  ", driverPhoto: "" }, { service_type: "CAR" });
  assertEquals(d.plate, null);
  assertEquals(d.photoUrl, null);
  assertEquals(d.vehicleType, "CAR");
});
