// Bloqueio que nao grava nao pode sair como "bloqueado": avisa a falha e lanca,
// para o job `evaluation` tentar de novo. O `index.ts` sobe o servidor ao ser
// importado, entao a prova e sobre o fonte.
import { assert, assertMatch, assertStringIncludes } from "https://deno.land/std@0.224.0/assert/mod.ts";

const fonte = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("falha no bloqueio gera alerta proprio e lanca antes do alerta de bloqueado", () => {
  const inicio = fonte.indexOf("if (blockError) {");
  const bloqueado = fonte.indexOf("foi bloqueado devido a risco", inicio);
  assert(inicio > -1 && bloqueado > inicio, "o bloqueio voltou a nao checar o erro");
  const ramo = fonte.slice(inicio, bloqueado);
  assertStringIncludes(ramo, "title: 'Falha ao bloquear motorista'");
  assertStringIncludes(ramo, "severity: 'CRITICAL'");
  assertStringIncludes(ramo, "despacharAlerta(");
  assertMatch(ramo, /throw new Error\(`Falha ao bloquear o motorista/);
});
