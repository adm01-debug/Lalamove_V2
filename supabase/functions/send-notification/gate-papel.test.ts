/**
 * Gate de papel do `send-notification`.
 *
 * `verify_jwt = true` (supabase/config.toml:25) so garante sessao valida. Antes
 * deste gate, um `viewer` autenticado disparava `title`/`message` arbitrarios
 * nos canais configurados (WhatsApp/e-mail/Slack/Zapp) como se fosse alerta do
 * sistema: os gatilhos privilegiados eram de service_role, mas o envio em si
 * nao tinha checagem de papel nenhuma.
 *
 * O risco de trancar esta edge e o oposto: 8 edges chamam ela por dentro
 * (job-worker, escalate-alerts, lalamove-webhook, lalamove-api, ...). Por isso
 * os dois casos de comportamento aqui sao justamente "service_role continua
 * passando" e "viewer e recusado".
 */
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

const URL_ = "https://projeto.supabase.co";
const ANON = "anon-key";
const SERVICE = "service-role-key";
const PAPEIS = ["operator", "manager", "admin"];

Deno.env.set("SUPABASE_URL", URL_);
Deno.env.set("SUPABASE_ANON_KEY", ANON);
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", SERVICE);

const json = (body: unknown, status = 200) =>
  new Response(body === undefined ? "" : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

function stubRoles(dbRoles: string[]) {
  return (url: string) => {
    if (url.includes("/auth/v1/user")) {
      return json({ id: "u1", aud: "authenticated", app_metadata: {}, user_metadata: {} });
    }
    if (url.includes("/rest/v1/user_roles")) {
      return json(dbRoles.map((role) => ({ role, expires_at: null })));
    }
    return json({ message: "rota inesperada" }, 404);
  };
}

async function comFetch(handler: (url: string) => Response, fn: () => Promise<void>) {
  const original = globalThis.fetch;
  globalThis.fetch = ((input: RequestInfo | URL) =>
    Promise.resolve(handler(String(input)))) as typeof fetch;
  try {
    await fn();
  } finally {
    globalThis.fetch = original;
  }
}

const auth = () => import("../_shared/auth.ts");

Deno.test("gate: chamada interna com service_role continua passando (as 8 edges que chamam)", async () => {
  let bateuNaRede = false;
  await comFetch((url) => {
    bateuNaRede = true;
    return json({ message: "nao deveria consultar" }, 500);
  }, async () => {
    const { requireRole } = await auth();
    const req = new Request("https://x/send-notification", {
      headers: { Authorization: `Bearer ${SERVICE}` },
    });
    const { error } = await requireRole(req, PAPEIS, {});
    assertEquals(error, null);
  });
  // O atalho de service_role nao pode custar ida a Auth API: cada alerta de cron
  // pagaria a latencia.
  assertEquals(bateuNaRede, false);
});

Deno.test("gate: viewer autenticado e recusado com 403", async () => {
  await comFetch(stubRoles(["viewer"]), async () => {
    const { requireRole } = await auth();
    const req = new Request("https://x/send-notification", {
      headers: { Authorization: "Bearer jwt-do-viewer" },
    });
    const { error } = await requireRole(req, PAPEIS, {});
    assert(error, "viewer precisa ser recusado");
    assertEquals(error.status, 403);
  });
});

Deno.test("gate: operator passa (o reenvio manual de evento geo e trabalho de operador)", async () => {
  await comFetch(stubRoles(["operator"]), async () => {
    const { requireRole } = await auth();
    const req = new Request("https://x/send-notification", {
      headers: { Authorization: "Bearer jwt-do-operador" },
    });
    const { error } = await requireRole(req, PAPEIS, {});
    assertEquals(error, null);
  });
});

Deno.test("gate: sem Authorization e 401, sem consultar a Auth API", async () => {
  let bateuNaRede = false;
  await comFetch((url) => {
    bateuNaRede = true;
    return json({}, 200);
  }, async () => {
    const { requireRole } = await auth();
    const { error } = await requireRole(new Request("https://x/send-notification"), PAPEIS, {});
    assert(error, "sem Bearer precisa ser recusado");
    assertEquals(error.status, 401);
  });
  assertEquals(bateuNaRede, false);
});

Deno.test("gate: a edge realmente chama requireRole com operator/manager/admin", async () => {
  // Asserir o LITERAL da chamada, nao o comentario acima dela: senao o teste
  // passaria com o gate apagado.
  const fonte = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  const chamada =
    'const auth = await requireRole(req, ["operator", "manager", "admin"], corsFor(req));';
  assert(fonte.includes(chamada), "a chamada do gate sumiu ou mudou de papeis");
  assert(
    fonte.includes("if (auth.error) return auth.error;"),
    "o retorno do gate precisa cortar a requisicao",
  );
  // O gate tem de vir ANTES de qualquer trabalho: se rodasse depois do
  // createClient/loadMessagingSettings, um viewer ja teria feito a edge ler o
  // banco antes do 403.
  assert(
    fonte.indexOf(chamada) < fonte.indexOf("loadMessagingSettings("),
    "o gate precisa vir antes de a edge tocar o banco",
  );
});
