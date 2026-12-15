// B-043 / etapa 263: o CHECK de fallback_channel aceita 'bitrix24', mas o
// Bitrix24 nao e despachavel pelo `dispatch` (precisa de ids numericos). Antes,
// o alerta caia no default com "Unsupported channel: bitrix24" e nao saia nada.
import { assertEquals, assert } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { FALLBACK_CHANNELS, isFallbackChannelSuportado } from "./fallback-channels.ts";

const raiz = new URL("../../../", import.meta.url);
const fonte = await Deno.readTextFile(new URL("supabase/functions/send-notification/index.ts", raiz));
const migration = await Deno.readTextFile(
  new URL("supabase/migrations/20260712221144_f9eda2dc-4805-4cce-b99b-e3d2826ca6cb.sql", raiz),
);

Deno.test("bitrix24 nao e aceito como canal de fallback", () => {
  assertEquals(isFallbackChannelSuportado("bitrix24"), false);
});

Deno.test("canais que o dispatch conhece continuam aceitos", () => {
  for (const canal of ["whatsapp", "email", "slack", "sms", "n8n"]) {
    assert(isFallbackChannelSuportado(canal), `${canal} deveria ser aceito`);
  }
  assertEquals(isFallbackChannelSuportado(null), false);
  assertEquals(isFallbackChannelSuportado(""), false);
  assertEquals(isFallbackChannelSuportado("telegram"), false);
});

Deno.test("a lista cobre exatamente os cases do switch de dispatch", () => {
  const i = fonte.indexOf("switch (channel) {");
  assert(i > 0);
  const fim = fonte.indexOf("default:", i);
  const bloco = fonte.slice(i, fim);
  const cases = [...bloco.matchAll(/case "([a-z0-9]+)":/g)].map((m) => m[1]);
  // `zapp` esta no switch mas nao em FALLBACK_CHANNELS: ele nao e contingencia,
  // e canal primario com coluna propria (`notify_zapp_message`) e o CHECK do
  // banco nao aceita 'zapp' em `fallback_channel`.
  assertEquals(
    cases.filter((c) => c !== "zapp").sort(),
    [...FALLBACK_CHANNELS].sort(),
  );
  assert(cases.includes("zapp"), "o switch precisa saber despachar o Zapp");
});

Deno.test("o laco de fallback recusa antes de chamar dispatch e registra o motivo", () => {
  const i = fonte.indexOf("if (needFallback && cfg.fallback_channel)");
  assert(i > 0);
  const bloco = fonte.slice(i, fonte.indexOf('} else {', i));
  assert(bloco.includes("isFallbackChannelSuportado"), "o laco nao checa o canal");
  assert(bloco.includes("recordNotificationLog"), "nada e registrado em alerts_sent");
  const posCheca = bloco.indexOf("isFallbackChannelSuportado");
  const posDispatch = bloco.indexOf("await dispatch(");
  assert(posCheca < posDispatch, "o dispatch roda antes da checagem");
});

Deno.test("o CHECK do banco ainda aceita bitrix24 (por isso a recusa vive no codigo)", () => {
  assert(/fallback_channel[^;]*bitrix24/i.test(migration), "a migration mudou — revisar esta guarda");
});

// ── Etapa 236: contingencia nao dispara por supressao ────────────────────────
const posContadores = fonte.indexOf("let deliveredCount = 0;");
const posDispatch = fonte.indexOf("const dispatch = async (");
const posContingencia = fonte.indexOf("if (needFallback && cfg.fallback_channel)");

/** Corpo de uma funcao de primeira linha, do `{` de abertura ate o fechamento equilibrado. */
function corpoDaFuncao(inicioAssinatura: number): string {
  // O objeto desestruturado dos parametros tambem tem `{`: a chave do corpo
  // vem depois da tipagem de retorno.
  const seta = fonte.indexOf("=> {", inicioAssinatura);
  const abre = seta > 0 ? seta + 3 : fonte.indexOf("{", inicioAssinatura);
  let nivel = 0;
  for (let i = abre; i < fonte.length; i++) {
    if (fonte[i] === "{") nivel++;
    else if (fonte[i] === "}") {
      nivel--;
      if (nivel === 0) return fonte.slice(abre, i + 1);
    }
  }
  throw new Error("funcao sem fechamento");
}

Deno.test("etapa 236: a contagem de entregues/suprimidos acontece no ponto unico de saida", () => {
  assert(posContadores > 0, "deliveredCount nao existe");
  assert(posContadores < posDispatch, "os contadores precisam nascer antes do dispatch");
  // Os dois lacos de destinatario passam por dispatch; e o unico lugar que ve
  // todos os desfechos, inclusive dedup, opt-out e limite do motorista.
  const corpo = corpoDaFuncao(posDispatch);
  assert(corpo.includes("dispatchUnaccounted"), "o dispatch nao delega para o despacho contabilizado");
  assert(corpo.includes("acct("), "o dispatch nao conta o desfecho (sucesso e supressao)");
  const posContabilizado = fonte.indexOf("const dispatchUnaccounted = async (");
  assert(posContabilizado > posDispatch, "o despacho sem contabilidade deveria vir depois do wrapper");
});

Deno.test("etapa 236: opt-out, dedup e telefone invalido contam como supressao, nao como falha", () => {
  const i = fonte.indexOf("const SUPPRESSION_ERRORS");
  const bloco = fonte.slice(i, fonte.indexOf("]", i));
  for (const motivo of ["opted_out", "rate_limited", "invalid_phone"]) {
    assert(bloco.includes(`"${motivo}"`), `${motivo} deveria ser supressao`);
  }
});

Deno.test("etapa 236: a contingencia exige zero entregue E zero suprimido", () => {
  const inicio = fonte.lastIndexOf("const needFallback", posContingencia);
  const linha = fonte.slice(inicio, fonte.indexOf(";", inicio) + 1);
  assert(
    linha.includes("deliveredCount === 0 && suppressedCount === 0"),
    `condicao da contingencia: ${linha}`,
  );
  // `anyAttempted` era marcado antes de decidir a tentativa, entao supressao
  // virava "tudo falhou" e o contato recebia pelo segundo canal.
  assert(!linha.includes("anyAttempted"), "a condicao voltou a olhar tentativa, nao resultado");
});

Deno.test("etapa 236: os canais fora dos lacos tambem contam o desfecho", () => {
  // Zapp: passa por `dispatchIfNew`, que delega ao `dispatch` (onde o `acct`
  // conta sucesso, falha e supressao).
  const inicioZapp = fonte.indexOf("// Zapp Web");
  assert(inicioZapp > 0, "bloco do Zapp nao encontrado");
  const blocoZapp = fonte.slice(inicioZapp, fonte.indexOf("// N8N Webhook", inicioZapp));
  assert(
    blocoZapp.includes('dispatchIfNew("zapp"'),
    "o Zapp nao passa pelo despacho contabilizado",
  );
  assert(
    blocoZapp.includes("notify_zapp_message"),
    "o bloco do Zapp nao checa a coluna da configuracao",
  );

  // N8N nao tem destinatario unico: chama `dispatchUnaccounted` direto e conta
  // o desfecho na mao.
  const inicioN8n = fonte.indexOf("// N8N Webhook");
  assert(inicioN8n > 0, "bloco do N8N nao encontrado");
  const fimN8n = fonte.indexOf("// ── Fallback channel", inicioN8n);
  const blocoN8n = fonte.slice(inicioN8n, fimN8n > inicioN8n ? fimN8n : inicioN8n + 900);
  assert(
    blocoN8n.includes("acct("),
    "o N8N nao contabiliza o resultado (falha ali nunca liberaria a contingencia)",
  );
});
