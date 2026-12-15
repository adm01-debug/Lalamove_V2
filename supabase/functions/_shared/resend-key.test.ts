import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { resolveResendKey } from "./resend-key.ts";

const cofreVazio = async () => null;

Deno.test("secret presente vence e o cofre nem e consultado", async () => {
  let consultou = false;
  const chave = await resolveResendKey(
    () => "re_secret",
    async () => {
      consultou = true;
      return "re_cofre";
    },
  );
  assertEquals(chave, "re_secret");
  assertEquals(consultou, false);
});

Deno.test("sem secret a chave vem do cofre", async () => {
  assertEquals(await resolveResendKey(() => undefined, async () => "re_cofre"), "re_cofre");
});

Deno.test("secret em branco nao conta como configurado", async () => {
  assertEquals(await resolveResendKey(() => "   ", async () => "re_cofre"), "re_cofre");
});

Deno.test("sem secret e sem cofre devolve null (borda responde 503)", async () => {
  assertEquals(await resolveResendKey(() => undefined, cofreVazio), null);
});

Deno.test("cofre com valor vazio devolve null", async () => {
  assertEquals(await resolveResendKey(() => undefined, async () => ""), null);
});
