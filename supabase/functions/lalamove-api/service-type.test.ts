import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { derivarVehicleType, serviceTypePersistivel } from "./service-type.ts";

const ENUM = new Set(["MOTORCYCLE", "CAR", "VAN", "TRUCK"]);

Deno.test("[pedido] LALAGO (padrão da tela) deriva MOTORCYCLE sem quebrar o enum", () => {
  assertEquals(derivarVehicleType("LALAGO"), "MOTORCYCLE");
});

Deno.test("[pedido] LALAPRO/HATCHBACK derivam CAR", () => {
  assertEquals(derivarVehicleType("LALAPRO"), "CAR");
  assertEquals(derivarVehicleType("HATCHBACK"), "CAR");
});

Deno.test("[pedido] UV_FIORINO deriva VAN e TRUCK330 deriva TRUCK", () => {
  assertEquals(derivarVehicleType("UV_FIORINO"), "VAN");
  assertEquals(derivarVehicleType("TRUCK330"), "TRUCK");
});

Deno.test("[pedido] nenhum serviceType conhecido sai do enum do banco", () => {
  const todos = [
    'LALAGO', 'LALAPRO', 'LALAGOFOUR', 'CAR', 'CARFOURH', 'HATCHBACK', 'HATCHFOURH',
    'UV_FIORINO', 'UV_4H', 'VAN', 'VANFOURH', 'TRUCK330', 'TRUCK3_5T', 'TRUCK_6H',
  ];
  for (const s of todos) assertEquals(ENUM.has(derivarVehicleType(s)), true, `saiu do enum: ${s}`);
});

Deno.test("[pedido] valor desconhecido ou ausente cai no padrão do banco", () => {
  assertEquals(derivarVehicleType("SERVICO_NOVO_2027"), "MOTORCYCLE");
  assertEquals(derivarVehicleType(undefined), "MOTORCYCLE");
  assertEquals(derivarVehicleType(null), "MOTORCYCLE");
});

Deno.test("[pedido] minúsculo também resolve", () => {
  assertEquals(derivarVehicleType("lalapro"), "CAR");
});

Deno.test("[pedido] service_type so grava valor que passa no CHECK do banco", () => {
  assertEquals(serviceTypePersistivel("LALAGO"), "LALAGO");
  assertEquals(serviceTypePersistivel("trunk330"), null);
  assertEquals(serviceTypePersistivel("SERVICO_NOVO_2027"), null);
  assertEquals(serviceTypePersistivel(undefined), null);
});
