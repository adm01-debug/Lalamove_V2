// E167: a ponte com o banco externo nao apaga. Le o proprio index.ts porque o modulo sobe o servidor
// ao ser importado.
import { assert } from "https://deno.land/std@0.224.0/assert/mod.ts";

Deno.test("external-db-bridge nao tem caminho de apagar no banco externo", async () => {
  const fonte = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  assert(!/\.delete\s*\(/.test(fonte), "voltou a existir .delete() na ponte");
  assert(fonte.includes("Apagar registro nao e permitido"), "a recusa sumiu");
});
