import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { diffOrderEdit } from "./editSummary.ts";

const PARADA_1 = { stop_index: 0, address: "Rua A, 10", contact_name: "Ana", contact_phone: "+5541911112222" };
const PARADA_2 = { stop_index: 1, address: "Rua B, 20", contact_name: "Bruno", contact_phone: "+5541933334444" };

Deno.test("etapa 107: endereco alterado aparece no resumo e vira patch", () => {
  const diff = diffOrderEdit(
    { stops: [{ address: "Rua C, 30", name: "Ana", phone: "+5541911112222" }] },
    [PARADA_1],
  );
  assertEquals(diff.summary, "Endereco da parada 1 mudou.");
  assertEquals(diff.patches, [{ stopIndex: 0, address: "Rua C, 30" }]);
});

Deno.test("etapa 107: contato alterado (nome e telefone) vira um item so", () => {
  const diff = diffOrderEdit(
    { stops: [{ address: "Rua A, 10", name: "Ana Maria", phone: "+5541955556666" }] },
    [PARADA_1],
  );
  assertEquals(diff.summary, "Contato da parada 1 mudou.");
  assertEquals(diff.patches, [{ stopIndex: 0, contact_name: "Ana Maria", contact_phone: "+5541955556666" }]);
});

Deno.test("etapa 107: sem mudanca real nao gera resumo nem patch", () => {
  const diff = diffOrderEdit(
    { stops: [{ address: " rua a, 10 ", name: "ana", phone: "+5541911112222" }] },
    [PARADA_1],
  );
  assertEquals(diff.summary, null);
  assertEquals(diff.patches, []);
});

Deno.test("etapa 107: parada nova e parada removida aparecem no resumo", () => {
  const nova = diffOrderEdit(
    { stops: [{ address: "Rua A, 10" }, { address: "Rua B, 20" }, { address: "Rua D, 40" }] },
    [PARADA_1, PARADA_2],
  );
  assertEquals(nova.summary, "Parada 3 entrou.");
  assertEquals(nova.patches, [{ stopIndex: 2, address: "Rua D, 40" }]);

  const menor = diffOrderEdit({ stops: [{ address: "Rua A, 10" }] }, [PARADA_1, PARADA_2]);
  assertEquals(menor.summary, "Parada 2 saiu.");
  assertEquals(menor.patches, []);
});

Deno.test("etapa 107: resumo para no segundo item e conta o resto (SMS de 160)", () => {
  const diff = diffOrderEdit(
    {
      stops: [
        { address: "Rua Z, 99", name: "Zeca" },
        { address: "Rua Y, 88", name: "Yara" },
      ],
      priceBreakdown: { total: 45 },
    },
    [PARADA_1, PARADA_2],
  );
  assertEquals(
    diff.summary,
    "Endereco e contato da parada 1 mudaram, endereco e contato da parada 2 mudaram e mais 1.",
  );
});

Deno.test("etapa 107: valor so entra quando mudou de verdade", () => {
  const igual = diffOrderEdit({ stops: [{ address: "Rua A, 10" }], priceBreakdown: { total: 30 } }, [PARADA_1], 30);
  assertEquals(igual.summary, null);

  const mudou = diffOrderEdit({ priceBreakdown: { total: 45.5 } }, [], 30);
  assertEquals(mudou.summary, "Valor agora R$ 45,50.");
});

Deno.test("etapa 107: payload sem paradas nao inventa resumo de parada", () => {
  const diff = diffOrderEdit({ priceBreakdown: { total: 30 } }, [PARADA_1], 30);
  assertEquals(diff.summary, null);
  assertEquals(diff.patches, []);
});
Deno.test("etapa 107: mudanca de horario agendado entra no resumo e devolve scheduledAt", () => {
  const diff = diffOrderEdit(
    { scheduleAt: "2026-03-04T13:00:00.000Z" },
    [],
    null,
    "2026-03-04T10:00:00.000Z",
  );
  assertEquals(diff.summary, "Horario agora 04/03 10:00.");
  assertEquals(diff.scheduledAt, "2026-03-04T13:00:00.000Z");
});

Deno.test("etapa 107: mesmo horario em formato diferente nao gera aviso", () => {
  const diff = diffOrderEdit(
    { scheduleAt: "2026-03-04T10:00:00.00Z" },
    [],
    null,
    "2026-03-04T10:00:00.000Z",
  );
  assertEquals(diff.summary, null);
  assertEquals(diff.scheduledAt, undefined);
});

Deno.test("etapa 107: horario novo quando antes nao havia agendamento", () => {
  const diff = diffOrderEdit(
    { scheduled_at: "2026-03-04T13:00:00.000Z" },
    [],
    null,
    null,
  );
  assertEquals(diff.summary, "Horario agora 04/03 10:00.");
  assertEquals(diff.scheduledAt, "2026-03-04T13:00:00.000Z");
});
