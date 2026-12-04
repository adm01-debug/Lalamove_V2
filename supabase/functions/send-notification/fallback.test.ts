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
  assertEquals(cases.sort(), [...FALLBACK_CHANNELS].sort());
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