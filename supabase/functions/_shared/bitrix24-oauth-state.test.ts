import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { assinarState, STATE_TTL_MS, verificarState } from "./bitrix24-oauth-state.ts";

const SEGREDO = "segredo-de-teste";

Deno.test("state gerado a partir de get_auth_url e aceito no retorno", async () => {
  const state = await assinarState(SEGREDO);
  const r = await verificarState(SEGREDO, state);
  assertEquals(r.ok, true);
});

Deno.test("state assinado com outro segredo e recusado", async () => {
  const state = await assinarState(SEGREDO);
  const r = await verificarState("outro-segredo", state);
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.motivo, "assinatura do state invalida");
});

Deno.test("state adulterado (expira trocado) e recusado", async () => {
  const state = await assinarState(SEGREDO);
  const [, nonce, assinatura] = state.split(".");
  const futuro = Math.floor((Date.now() + 10 * 3600_000) / 1000);
  const r = await verificarState(SEGREDO, `${futuro}.${nonce}.${assinatura}`);
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.motivo, "assinatura do state invalida");
});

Deno.test("state vencido e recusado mesmo com assinatura valida", async () => {
  const agora = Date.now();
  const state = await assinarState(SEGREDO, agora);
  const r = await verificarState(SEGREDO, state, agora + STATE_TTL_MS + 1000);
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.motivo, "state expirado");
});

Deno.test("state ausente ou malformado e recusado", async () => {
  assertEquals((await verificarState(SEGREDO, null)).ok, false);
  assertEquals((await verificarState(SEGREDO, "abc")).ok, false);
  assertEquals((await verificarState(SEGREDO, "a.b")).ok, false);
});

Deno.test("sem segredo configurado nada e assinado nem aceito (fail-closed)", async () => {
  let lancou = false;
  try {
    await assinarState("");
  } catch {
    lancou = true;
  }
  assertEquals(lancou, true);
  assertEquals((await verificarState("", "1.2.3")).ok, false);
});