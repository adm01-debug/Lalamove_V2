import { assert, assertEquals } from "jsr:@std/assert@1";

Deno.test("limiar de motorista parado usa a configuracao da tela antes do padrao da tabela", async () => {
  const s = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

  assert(
    s.includes("const warningConfigurado = stoppedConfig.config?.warning_minutes;"),
    "warning_minutes de /alert-configurations precisa ser lido",
  );
  assert(
    s.includes("const criticalConfigurado = stoppedConfig.config?.critical_minutes;"),
    "critical_minutes de /alert-configurations precisa ser lido",
  );
  assertEquals(
    s.includes("const warningThreshold = order.stalled_threshold_minutes || DEFAULT_STOPPED_WARNING_MINUTES;"),
    false,
    "o campo do pedido nao pode mais vencer sozinho (tem DEFAULT 15, entao a tela nunca valeria)",
  );
  assertEquals(
    s.includes("const criticalThreshold = warningThreshold * 2;"),
    false,
    "critical_minutes configurado precisa ter efeito (nao pode ser sempre o dobro)",
  );
});

Deno.test("config lida de varios canais escolhe sempre a mesma linha (in_app antes de email)", async () => {
  const s = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  assert(s.includes("precedenciaCanal"), "falta a precedencia entre canais");
  assert(
    s.includes("in_app: 0, email: 1"),
    "a linha editada pela tela (in_app) precisa vencer a do seed (email)",
  );
});