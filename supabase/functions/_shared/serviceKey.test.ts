import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { isServiceKeyToken } from "./serviceKey.ts";
import { isServiceRoleCaller } from "../send-notification/escalation.ts";
import { uidFromJwt } from "../geo-gateway/rate-limit.ts";
import { getCaller } from "../route-analyzer/gate.ts";

const NOVA = "sb_secret_teste_formato_novo";

async function comEnv(vars: Record<string, string>, fn: () => void | Promise<void>) {
  const antes = Object.keys(vars).map((k) => [k, Deno.env.get(k)] as const);
  for (const [k, v] of Object.entries(vars)) Deno.env.set(k, v);
  try {
    await fn();
  } finally {
    for (const [k, v] of antes) v === undefined ? Deno.env.delete(k) : Deno.env.set(k, v);
  }
}

function req(token: string): Request {
  return new Request("https://x/f", { headers: { Authorization: `Bearer ${token}` } });
}

const NOVAS = { SUPABASE_SECRET_KEYS: JSON.stringify({ default: NOVA, dispatcher: `${NOVA}_2` }) };

Deno.test("isServiceKeyToken: aceita a chave da env e todas as nomeadas", () =>
  comEnv({ ...NOVAS, SUPABASE_SERVICE_ROLE_KEY: "chave-da-env" }, () => {
    assertEquals(isServiceKeyToken("chave-da-env"), true);
    assertEquals(isServiceKeyToken(NOVA), true);
    assertEquals(isServiceKeyToken(`${NOVA}_2`), true);
  }));

Deno.test("isServiceKeyToken: recusa vazio, prefixo certo com valor errado e chave publicavel", () =>
  comEnv(NOVAS, () => {
    assertEquals(isServiceKeyToken(""), false);
    assertEquals(isServiceKeyToken("sb_secret_outro_valor_qualquer"), false);
    assertEquals(isServiceKeyToken("sb_publishable_teste"), false);
  }));

Deno.test("isServiceKeyToken: env malformada ou vazia nao libera nem lanca", async () => {
  for (const valor of ["nao-e-json", "null", "[]", '{"default":""}', '{"default":1}']) {
    await comEnv({ SUPABASE_SECRET_KEYS: valor, SUPABASE_SERVICE_ROLE_KEY: "" }, () => {
      assertEquals(isServiceKeyToken(NOVA), false);
      assertEquals(isServiceKeyToken(""), false);
    });
  }
});

Deno.test("chamada interna com a chave nova e reconhecida como servico", () =>
  comEnv(NOVAS, () => {
    assertEquals(isServiceRoleCaller(req(NOVA)), true);
    assertEquals(uidFromJwt(req(NOVA)), null);
    assertEquals(getCaller(req(NOVA)), { uid: null, isServiceRole: true });
  }));

Deno.test("chave nova desconhecida continua sem privilegio de servico", () =>
  comEnv(NOVAS, () => {
    const outra = "sb_secret_de_outro_projeto";
    assertEquals(isServiceRoleCaller(req(outra)), false);
    assertEquals(uidFromJwt(req(outra)), "anon");
    assertEquals(getCaller(req(outra)), { uid: null, isServiceRole: false });
  }));
