// AI-2.3: o pedido pode ser criado e cobrado na Lalamove e o INSERT local falhar.
// O 500 some quando o operador fecha o modal, entao a falha precisa virar alerta
// no painel — senao o pedido pago fica invisivel para rastreio e conciliacao.
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

const fonte = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
const tipos = await Deno.readTextFile(
  new URL("../../../src/integrations/supabase/types.ts", import.meta.url),
);

Deno.test("insertError emite alerta CRITICAL antes de responder 500", () => {
  const inicio = fonte.indexOf("if (insertError) {");
  assert(inicio > -1, "o tratamento de insertError sumiu de lalamove-api/index.ts");
  const fim = fonte.indexOf("ORDER_NOT_PERSISTED", inicio);
  assert(fim > inicio, "ORDER_NOT_PERSISTED nao esta mais no bloco de insertError");
  const bloco = fonte.slice(inicio, fim + 200);
  assert(
    // Item 846: a gravacao passa pelo helper que, alem de inserir em alerts,
    // enfileira a notificacao — o alerta nao fica so no painel.
    bloco.includes("gravarAlertaComDespacho("),
    "o bloco de insertError precisa gravar em alerts, senao a falha so existe no log",
  );
  assert(bloco.includes("severity: 'CRITICAL'"), "uma cobranca sem pedido local e CRITICAL");
  assert(bloco.includes("orderData.orderId"), "o alerta precisa carregar o ID da Lalamove");
});

Deno.test("o tipo de alerta usado existe no enum alert_type", () => {
  // `\btype:` (e nao `type:`) para nao confundir metadata `subtype:` — esse
  // campo carrega subtipo de alerta, nao o enum alert_type.
  const tiposUsados = [...fonte.matchAll(/\btype:\s*'([A-Z_]+)'/g)].map((m) => m[1]);
  assert(tiposUsados.length > 0, "nenhum alerta tipado encontrado no arquivo");
  for (const t of tiposUsados) {
    assert(
      tipos.includes(`"${t}"`),
      `tipo de alerta '${t}' nao existe no enum alert_type — o INSERT falharia em producao`,
    );
  }
});

Deno.test("alertas nao quebram a resposta de erro do create-order", () => {
  // best-effort: o insert do alerta precisa estar dentro de try/catch para que um
  // erro de RLS/rede nao troque o 500 ORDER_NOT_PERSISTED por outro erro.
  const inicio = fonte.indexOf("if (insertError) {");
  const bloco = fonte.slice(inicio, fonte.indexOf("ORDER_NOT_PERSISTED", inicio) + 200);
  const posAlerta = bloco.indexOf("gravarAlertaComDespacho(");
  const tryAntes = bloco.lastIndexOf("try {", posAlerta);
  assertEquals(tryAntes > -1, true, "o insert do alerta precisa de try/catch");
  assert(
    bloco.indexOf("catch (_)", posAlerta) > posAlerta,
    "o catch do alerta precisa vir depois do insert",
  );
});