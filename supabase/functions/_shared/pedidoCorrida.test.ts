// E284: a corrida pedida pelo Loggi volta ao Loggi com o mesmo loggi_corrida_id
// e o motorista que vai buscar — sem telefone e sem quebrar quando falta peca.
import { assertEquals } from "https://deno.land/std@0.224.0/testing/asserts.ts";
import { lerPedidoCorrida } from "../_shared/pedidoCorrida.ts";

const chamadasRpc: Array<{ nome: string; args: Record<string, unknown> }> = [];

function fakeSupabase(opts: {
  pedido?: Record<string, unknown> | null;
  rpcData?: Record<string, unknown> | null;
  rpcErro?: boolean;
}) {
  const pedido = opts.pedido === undefined
    ? { id: "c1", lalamove_id: "L-1", driver_id: "d1" }
    : opts.pedido;
  return {
    from: () => {
      const q = { select: () => q, eq: () => q, maybeSingle: () => Promise.resolve({ data: pedido, error: null }) };
      return q;
    },
    rpc: (nome: string, args: Record<string, unknown>) => {
      chamadasRpc.push({ nome, args });
      return Promise.resolve({ data: opts.rpcData ?? null, error: opts.rpcErro ? { message: "nao instalada" } : null });
    },
  } as never;
}

Deno.test("corrida pedida pelo Loggi devolve loggi_corrida_id, primeiro nome e placa", async () => {
  const supabase = fakeSupabase({
    rpcData: { loggi_corrida_id: "loggi-777", motorista_primeiro_nome: "Carlos", veiculo_placa: "ABC1D23" },
  });
  const r = await lerPedidoCorrida(supabase, "c1");
  assertEquals(r, {
    corrida_id: "c1",
    lalamove_id: "L-1",
    driver_id: "d1",
    pedido_origem_id: "loggi-777",
    motorista_primeiro_nome: "Carlos",
    veiculo_placa: "ABC1D23",
  });
  assertEquals(chamadasRpc, [{ nome: "promo_corrida_do_loggi_motorista", args: { p_lalamove_order_id: "c1" } }]);
  chamadasRpc.length = 0;
});

Deno.test("corrida nascida na tela: origem e motorista ficam nulos", async () => {
  const r = await lerPedidoCorrida(fakeSupabase({ rpcData: {} }), "c1");
  assertEquals(r?.pedido_origem_id, null);
  assertEquals(r?.motorista_primeiro_nome, null);
  assertEquals(r?.veiculo_placa, null);
});

Deno.test("RPC ausente (migration ainda nao aplicada) nao derruba o webhook", async () => {
  const r = await lerPedidoCorrida(fakeSupabase({ rpcErro: true }), "c1");
  assertEquals(r?.corrida_id, "c1");
  assertEquals(r?.pedido_origem_id, null);
});

Deno.test("pedido inexistente devolve null", async () => {
  assertEquals(await lerPedidoCorrida(fakeSupabase({ pedido: null }), "c1"), null);
});