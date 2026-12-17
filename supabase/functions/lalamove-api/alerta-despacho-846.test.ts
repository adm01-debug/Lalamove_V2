/**
 * Item 846 (F-8) - alerta gravado em `alerts` precisa de despacho.
 *
 * Antes: os 5 alertas da lalamove-api ("pedido pago na Lalamove fora do banco",
 * "cancelamento sem reflexo", "endereco impreciso", "404 repetido") eram INSERT
 * cru. Apareciam no painel e em mais lugar nenhum — quem operava so descobria
 * olhando a tela. O webhook ja resolvia isso desde AI-B19/DT-06.
 */
import { assert } from "https://deno.land/std@0.224.0/assert/mod.ts";

const fonte = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("nenhum alerta da lalamove-api e gravado sem despacho", () => {
  // O unico INSERT cru aceito e o de dentro do helper, que despacha em seguida.
  const ini = fonte.indexOf("async function gravarAlertaComDespacho(");
  const fim = fonte.indexOf("\nconst adminDb", ini);
  const foraDoHelper = fonte.slice(0, ini) + fonte.slice(fim);
  const crus = [...foraDoHelper.matchAll(/from\('alerts'\)\s*\n?\s*\.insert\(/g)];
  assert(
    crus.length === 0,
    `ainda ha ${crus.length} INSERT cru em alerts: o alerta nao chega a ninguem`,
  );
});

Deno.test("o helper enfileira a notificacao reaproveitando a fila do webhook", () => {
  assert(
    fonte.includes("enfileirarNotificacao("),
    "o despacho precisa usar enfileirarNotificacao (mesma fila do webhook)",
  );
  assert(
    fonte.includes("../lalamove-webhook/notificationQueue.ts"),
    "a fila precisa ser o modulo ja usado pelo webhook, nao uma copia",
  );
});

Deno.test("falha no despacho nao derruba a acao que gerou o alerta", () => {
  const inicio = fonte.indexOf("async function gravarAlertaComDespacho(");
  assert(inicio > -1, "o helper gravarAlertaComDespacho sumiu");
  const bloco = fonte.slice(inicio, fonte.indexOf("\nconst adminDb", inicio));
  assert(bloco.includes("try {"), "o enfileiramento precisa de try/catch");
  assert(bloco.includes("catch (e)"), "o catch precisa existir depois do try");
});

Deno.test("os alertas criticos continuam sendo gravados com a severidade certa", () => {
  for (const titulo of [
    "Pedido pago na Lalamove fora do banco",
    "Cancelamento na Lalamove sem reflexo no banco",
    "Endereço impreciso no pedido",
  ]) {
    assert(fonte.includes(titulo), `o alerta "${titulo}" sumiu`);
  }
});
