// Etapa 183: toda chamada a terceiro nas edges de integracao carrega prazo.
//
// Estes quatro arquivos falam com Bitrix, Lalamove e com as proprias funcoes.
// Sem `signal`, um provedor que aceita a conexao e nunca responde prende a
// invocacao ate o limite de parede da plataforma, e onde existe retry cada
// tentativa pendura de novo. O teste e estatico de proposito: o `await fetch(`
// cru e o que volta a aparecer no proximo metodo escrito a mao.
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

const ARQUIVOS = [
  "bitrix24-sync",
  "rotate-tokens",
  "llm-wh",
  "lalamove-webhook",
];

Deno.test("chamada a terceiro nas edges de integracao tem prazo", async () => {
  const semPrazo: string[] = [];
  for (const nome of ARQUIVOS) {
    const fonte = await Deno.readTextFile(new URL(`../${nome}/index.ts`, import.meta.url));
    const chamadas = fonte.split("await fetch(").length - 1;
    const prazos = fonte.split("signal:").length - 1;
    if (prazos < chamadas) semPrazo.push(`${nome} (${chamadas} fetch, ${prazos} signal)`);
  }
  assertEquals(semPrazo, []);
});
