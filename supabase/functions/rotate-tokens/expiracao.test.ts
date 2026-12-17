import { assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import { JANELA_ROTACAO_HORAS, limiteDaJanela, novaExpiracao } from "./expiracao.ts";

const AGORA = new Date("2026-12-17T12:00:00.000Z");

Deno.test("janela: limite e duas horas a frente do agora", () => {
  assertEquals(limiteDaJanela(AGORA), "2026-12-17T14:00:00.000Z");
  assertEquals(JANELA_ROTACAO_HORAS, 2);
});

Deno.test("janela: nao modifica a data recebida", () => {
  const copia = AGORA.getTime();
  limiteDaJanela(AGORA);
  assertEquals(AGORA.getTime(), copia);
});

Deno.test("janela: atravessa a virada do dia sem perder horas", () => {
  assertEquals(limiteDaJanela(new Date("2026-12-17T23:30:00.000Z")), "2026-12-18T01:30:00.000Z");
});

Deno.test("novaExpiracao: soma expires_in em segundos", () => {
  assertEquals(novaExpiracao(3600, AGORA), "2026-12-17T13:00:00.000Z");
});

Deno.test("novaExpiracao: expires_in ausente nao gera data invalida", () => {
  assertEquals(novaExpiracao(0, AGORA), "2026-12-17T12:00:00.000Z");
  assertEquals(novaExpiracao(NaN, AGORA), "2026-12-17T12:00:00.000Z");
});

Deno.test("novaExpiracao: valor negativo nao empurra a validade para tras", () => {
  assertEquals(novaExpiracao(-600, AGORA), "2026-12-17T12:00:00.000Z");
});

Deno.test("novaExpiracao: fracao de segundo e truncada", () => {
  assertEquals(novaExpiracao(90.9, AGORA), "2026-12-17T12:01:30.000Z");
});
