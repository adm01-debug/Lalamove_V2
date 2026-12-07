// B-041 / etapa 261: em producao a edge de simulacao devolve 403 de ambiente e o
// app precisa dizer "so existe em desenvolvimento" (nao "falta permissao"), alem
// de nao exibir um botao que nunca pode funcionar. Guarda sobre o fonte dos dois
// arquivos porque a edge depende de Deno.env e o app de window.location.
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

const raiz = new URL("../../../", import.meta.url);
const edge = await Deno.readTextFile(new URL("supabase/functions/simulate-driver-movement/index.ts", raiz));
const pagina = await Deno.readTextFile(new URL("src/pages/LiveMapPage.tsx", raiz));
// O app guarda o codigo numa constante desde a f3ea666e; comparar o literal
// reprovava a guarda sem que o comportamento tivesse mudado.
const nomeConstante = pagina.match(/const\s+(\w+)\s*=\s*'SIMULATION_DISABLED'/)?.[1];
const leCodigoDeAmbiente = pagina.includes("body?.code === 'SIMULATION_DISABLED'") ||
  (Boolean(nomeConstante) && pagina.includes(`body?.code === ${nomeConstante}`));

Deno.test("edge: o 403 de ambiente traz o codigo SIMULATION_DISABLED", () => {
  const i = edge.indexOf("if (!isDev)");
  assert(i > 0, "gate de ambiente removido — a simulacao nunca pode rodar em producao");
  const bloco = edge.slice(i, edge.indexOf("\n    }", i));
  assert(bloco.includes("code: 'SIMULATION_DISABLED'"), "403 de ambiente sem codigo — o app nao distingue de falta de permissao");
  // Etapa 35: a resposta passou a usar jsonResponse, então o status é o 2º argumento.
  assert(
    bloco.includes(", 403, ") || bloco.includes("status: 403"),
    "o gate de ambiente precisa continuar sendo 403",
  );
});

Deno.test("edge: o 403 de papel continua sem codigo (mensagem de permissao)", () => {
  const i = edge.indexOf("if (!hasAccess)");
  assert(i > 0);
  const bloco = edge.slice(i, edge.indexOf("\n    }", i));
  assertEquals(bloco.includes("SIMULATION_DISABLED"), false);
});

Deno.test("app: 403 de ambiente e 403 de papel dao mensagens diferentes", () => {
  assert(leCodigoDeAmbiente, "app nao le o codigo de ambiente");
  assert(pagina.includes("Sem permissão para simular"), "mensagem de papel removida por engano");
  assert(pagina.includes("apenas em ambiente de desenvolvimento"), "mensagem de ambiente ausente");
});

Deno.test("app: o botao Simular so aparece quando a simulacao pode funcionar", () => {
  assert(pagina.includes("{simulationAvailable && ("), "botao de simulacao nao esta protegido pelo ambiente");
  assert(pagina.includes("const simulationAvailable = isSimulationAvailable();"));
});