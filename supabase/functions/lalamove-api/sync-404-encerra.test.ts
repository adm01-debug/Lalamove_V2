// 37 dos 50 pedidos ficaram "em transito" por quatro meses porque a Lalamove
// respondia 404 ERR_ORDER_NOT_FOUND e o sync transformava isso num item de
// errors[], terminando COMPLETED com synced: 0. O pedido nunca saia do status
// ativo. Se este contrato quebrar, o backlog volta a se acumular em silencio.
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

const fonte = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

function blocoDe(assinatura: string): string {
  const inicio = fonte.indexOf(assinatura);
  assert(inicio > -1, `sumiu: ${assinatura}`);
  return fonte.slice(inicio, inicio + 4000);
}

Deno.test("404 do provedor vem marcado como not_found, nao como erro generico", () => {
  const bloco = blocoDe("if (response.status === 404) {");
  assert(
    bloco.includes("not_found: true"),
    "o 404 precisa sair marcado; sem a marca o chamador nao distingue pedido que nao existe de queda de rede",
  );
  assert(
    bloco.includes("return { error: errorDetail, status: 404"),
    "o 404 nao pode cair no retry: re-tentar um pedido inexistente so queima cota",
  );
});

Deno.test("syncActiveOrders encerra o pedido ausente em vez de so anotar erro", () => {
  const bloco = blocoDe("async function syncActiveOrders(");
  assert(
    bloco.includes("if (result.not_found)"),
    "sem o desvio para not_found o pedido ausente continua ativo para sempre",
  );
  assert(
    bloco.includes("registrarPedidoAusenteNoProvedor(supabase, order.id)"),
    "o 404 precisa passar pelo registro de ausencia (contagem + encerramento)",
  );
  assert(
    bloco.includes("encerrados"),
    "o relatorio do job precisa mostrar quantos foram encerrados",
  );
});

Deno.test("404 repetido encerra com EXPIRED e avisa o operador", () => {
  const bloco = blocoDe("async function registrarPedidoAusenteNoProvedor(");
  assert(
    bloco.includes("SYNC_404_PARA_ENCERRAR") || fonte.includes("SYNC_404_PARA_ENCERRAR"),
    "o limite de ocorrencias precisa existir para nao encerrar na primeira resposta avulsa",
  );
  assert(bloco.includes("status: 'EXPIRED'"), "o pedido encerrado vira EXPIRED");
  assert(
    bloco.includes("status_anterior_ao_encerramento"),
    "o status anterior precisa ficar no metadata: 8 PICKED_UP tinham entrega registrada",
  );
  assert(
    bloco.includes("from('alerts').insert"),
    "encerrar pedido sem avisar esconde do operador uma entrega possivelmente realizada",
  );
  assert(
    !bloco.includes("actual_delivery:"),
    "o encerramento nao pode apagar actual_delivery: entrega registrada e fato",
  );
});

Deno.test("o encerramento nao apaga o pedido", () => {
  const bloco = blocoDe("async function registrarPedidoAusenteNoProvedor(");
  assert(!bloco.includes(".delete()"), "encerrar e marcar, nunca apagar historico");
});

Deno.test("a migration de backlog existe e nao encerra nada por conta propria", async () => {
  const sql = await Deno.readTextFile(
    new URL("../../migrations/20270106110000_sync_404_encerra_pedido_ausente.sql", import.meta.url),
  );
  assert(
    sql.includes("enfileirar_sync_de_pedidos_ativos_antigos"),
    "a funcao de backlog precisa existir para tratar os pedidos ja presos",
  );
  assert(
    !/UPDATE\s+public\.lalamove_orders/i.test(sql),
    "a migration nao decide status: quem decide e a resposta do provedor, pedido por pedido",
  );
  assertEquals(
    (sql.match(/REVOKE ALL ON FUNCTION/g) ?? []).length,
    3,
    "SECURITY DEFINER precisa revogar PUBLIC, anon e authenticated",
  );
});
