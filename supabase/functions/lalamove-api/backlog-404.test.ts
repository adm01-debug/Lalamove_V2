// A migration de backlog enfileira sincronizacao para pedidos ativos antigos.
// Se ela passar a decidir status (UPDATE) ou expuser a funcao para anon, o
// encerramento deixa de depender da resposta do provedor e vira chute.
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

const sql = await Deno.readTextFile(
  new URL(
    "../../migrations/20270106110000_sync_404_encerra_pedido_ausente.sql",
    import.meta.url,
  ),
);

Deno.test("a funcao de backlog existe e usa add_job", () => {
  assert(sql.includes("enfileirar_sync_de_pedidos_ativos_antigos"));
  assert(sql.includes("public.add_job("), "precisa enfileirar pelo caminho oficial da fila");
  assert(sql.includes("'lalamove_sync'"), "o tipo do job e lalamove_sync");
});

Deno.test("a migration nao encerra nada por conta propria", () => {
  assertEquals(
    /UPDATE\s+public\.lalamove_orders/i.test(sql),
    false,
    "quem decide o status e a resposta do provedor, pedido por pedido",
  );
  assertEquals(/DELETE\s+FROM/i.test(sql), false, "nada e apagado");
});

Deno.test("SECURITY DEFINER revoga dos tres papeis", () => {
  assertEquals(
    (sql.match(/REVOKE ALL ON FUNCTION/g) ?? []).length,
    3,
    "precisa revogar PUBLIC, anon e authenticated",
  );
  assert(sql.includes("GRANT EXECUTE ON FUNCTION"), "service_role precisa executar");
  assert(sql.includes("SET search_path TO 'public'"), "SECURITY DEFINER exige search_path");
});
