import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { driverAutoEvaluationEnabled, type FeatureFlagReader } from "./featureFlag.ts";

function leitor(payload: { data: { is_enabled?: boolean | null } | null; error: unknown }): FeatureFlagReader {
  return {
    from(table: string) {
      assertEquals(table, "feature_flags");
      return {
        select() {
          return {
            eq(column: string, value: string) {
              assertEquals(column, "name");
              assertEquals(value, "driver_auto_evaluation");
              return { maybeSingle: () => Promise.resolve(payload) };
            },
          };
        },
      };
    },
  };
}

Deno.test("DT-41: flag desligada em producao desliga a avaliacao automatica", async () => {
  assertEquals(await driverAutoEvaluationEnabled(leitor({ data: { is_enabled: false }, error: null })), false);
});

Deno.test("DT-41: flag ligada mantem a avaliacao", async () => {
  assertEquals(await driverAutoEvaluationEnabled(leitor({ data: { is_enabled: true }, error: null })), true);
});

Deno.test("DT-41: sem linha na tabela a avaliacao acontece (default do seed)", async () => {
  assertEquals(await driverAutoEvaluationEnabled(leitor({ data: null, error: null })), true);
});

Deno.test("DT-41: falha de leitura nao derruba o fluxo do pedido", async () => {
  assertEquals(await driverAutoEvaluationEnabled(leitor({ data: null, error: { message: "timeout" } })), true);
});
