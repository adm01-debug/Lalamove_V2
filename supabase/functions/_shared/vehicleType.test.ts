import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  SERVICE_TYPES_ACEITOS,
  toServiceTypeColumn,
  toVehicleTypeEnum,
} from "./vehicleType.ts";

Deno.test("catalogo: os 14 serviceTypes do CHECK sao aceitos", () => {
  assertEquals(SERVICE_TYPES_ACEITOS.length, 14);
  for (const s of SERVICE_TYPES_ACEITOS) {
    assertEquals(toServiceTypeColumn(s), s);
    assertEquals(toServiceTypeColumn(s.toLowerCase()), s);
  }
});

Deno.test("todo serviceType do catalogo vira um valor valido do enum", () => {
  const validos = ["MOTORCYCLE", "CAR", "VAN", "TRUCK"];
  for (const s of SERVICE_TYPES_ACEITOS) {
    const v = toVehicleTypeEnum(s);
    assertEquals(validos.includes(v), true, `${s} -> ${v} nao esta no enum`);
  }
});

Deno.test("LALAGO (padrao da tela) nao derruba mais o insert", () => {
  assertEquals(toServiceTypeColumn("LALAGO"), "LALAGO");
  assertEquals(toVehicleTypeEnum("LALAGO"), "MOTORCYCLE");
});

Deno.test("tipo desconhecido nao vaza para o enum nem para o CHECK", () => {
  assertEquals(toServiceTypeColumn("FOGUETE"), null);
  assertEquals(toServiceTypeColumn(""), null);
  assertEquals(toServiceTypeColumn(undefined), null);
  assertEquals(toVehicleTypeEnum("FOGUETE"), "MOTORCYCLE");
  assertEquals(toVehicleTypeEnum(null), "MOTORCYCLE");
});
