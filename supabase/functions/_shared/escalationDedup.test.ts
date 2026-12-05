// Etapa 237 (B-037): o mesmo alerta nao pode ser escalonado uma vez por configuracao.
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { dedupByAlertId } from "./escalationDedup.ts";

Deno.test("etapa 237: duas configuracoes do mesmo tipo produzem 1 escalonamento", () => {
  const linhas = [
    { alert_id: "a1", alert_type: "LATE_DELIVERY", escalation_after_seconds: 900 },
    { alert_id: "a1", alert_type: "LATE_DELIVERY", escalation_after_seconds: 300 },
    { alert_id: "a2", alert_type: "LATE_DELIVERY", escalation_after_seconds: 900 },
  ];
  const saida = dedupByAlertId(linhas);
  assertEquals(saida.map((r) => r.alert_id), ["a1", "a2"]);
});

Deno.test("etapa 237: mantem a primeira ocorrencia, preservando a ordem do banco", () => {
  const [primeiro] = dedupByAlertId([
    { alert_id: "a1", escalation_after_seconds: 900 },
    { alert_id: "a1", escalation_after_seconds: 300 },
  ]);
  assertEquals(primeiro.escalation_after_seconds, 900);
});

Deno.test("etapa 237: lista ja unica passa intacta", () => {
  const linhas = [{ alert_id: "x" }, { alert_id: "y" }, { alert_id: "z" }];
  assertEquals(dedupByAlertId(linhas).length, 3);
});

Deno.test("etapa 237: lista vazia nao quebra", () => {
  assertEquals(dedupByAlertId([]).length, 0);
});
