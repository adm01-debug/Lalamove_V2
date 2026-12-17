// A #1208 ligou o despacho ao contrato da porta do Zapp e a #1216, montada sobre
// uma copia anterior de index.ts, desfez a ligacao sem nenhum teste acusar: os
// helpers (message-id, zapp.ts, escalation.ts) continuavam verdes sozinhos. Estes
// testes cobram a chamada, nao o helper.
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

const fonte = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("todo client_message_id leva o id do alerta", () => {
  // Sem ele o segundo alerta do mesmo tipo no mesmo pedido volta `duplicate` do
  // Zapp e conta como entregue sem ter saido.
  const chamadas = fonte.split("clientMessageId: buildClientMessageId({").slice(1);
  assertEquals(chamadas.length, 2, "mudou o numero de canais com id estavel: revise este teste");
  for (const trecho of chamadas) {
    assert(
      trecho.slice(0, trecho.indexOf("})")).includes("alertId: alert_id"),
      "buildClientMessageId sem alertId",
    );
  }
});

Deno.test("o e-mail do colaborador chega ao canal do Zapp", () => {
  assert(
    fonte.includes("collaboratorEmail: destino.email"),
    "o laco de colaboradores nao repassa o e-mail resolvido",
  );
  assert(
    fonte.includes("collaboratorEmail: extra.collaboratorEmail"),
    "o case whatsapp descarta o e-mail antes de chamar o canal",
  );
});

Deno.test("a deduplicacao usa a regra de escalation.ts, nao o campo cru do corpo", () => {
  assert(fonte.includes("skipDedupAutorizado(extra.skip_dedup, req)"));
  assert(fonte.includes("if (!isEscalation && !furaDedup)"));
});
