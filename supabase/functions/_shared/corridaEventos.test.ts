// LA-06 / RB-090: a transicao de status da corrida vira evento na malha, sem
// duplicar estado e sem poluir `evento_publicacao_falha` quando ninguem assina.
import { assertEquals } from "https://deno.land/std@0.224.0/testing/asserts.ts";
import {
  chaveCorridaStatus,
  publicarCorridaStatus,
  publicarTransicao,
} from "../_shared/corridaEventos.ts";

type RpcChamada = { nome: string; args: Record<string, unknown> };

function fakeSupabase(temDestino: boolean, falharRpc = false) {
  const rpcs: RpcChamada[] = [];
  let limite = 0;
  const client = {
    from() {
      const q = {
        select: () => q,
        eq: () => q,
        or: () => q,
        limit: () => {
          limite += 1;
          return Promise.resolve({
            data: temDestino ? [{ nome: "loggi.eventos" }] : [],
            error: null,
          });
        },
      };
      return q;
    },
    rpc: (nome: string, args: Record<string, unknown>) => {
      rpcs.push({ nome, args });
      return Promise.resolve({ data: "e1", error: falharRpc ? { message: "caiu" } : null });
    },
  };
  return { client: client as never, rpcs, limite: () => limite };
}

const env = {
  corrida_id: "c1",
  lalamove_id: "L-1",
  motorista_id: "d1",
  motivo: null,
  pedido_origem_id: null,
  atualizado_em: "2026-12-21T00:00:00.000Z",
};

Deno.test("sem destino ativo nao chama eventos_publicar (nao polui a fila de falha)", async () => {
  const { client, rpcs } = fakeSupabase(false);
  const r = await publicarCorridaStatus(client, { ...env, status: "COMPLETED", status_anterior: "PICKED_UP" });
  assertEquals(r, "sem_destino");
  assertEquals(rpcs.length, 0);
});

Deno.test("com destino, publica corrida.status@1 com ids e chave de negocio por estado", async () => {
  const { client, rpcs } = fakeSupabase(true);
  const r = await publicarCorridaStatus(client, { ...env, status: "COMPLETED", status_anterior: "PICKED_UP" });
  assertEquals(r, "publicado");
  assertEquals(rpcs.length, 1);
  const { nome, args } = rpcs[0];
  assertEquals(nome, "eventos_publicar");
  assertEquals(args.p_tipo, "corrida.status");
  assertEquals(args.p_origem, "lalamove");
  assertEquals(args.p_versao, 1);
  assertEquals(args.p_chave_unica, "lalamove:corrida:c1:COMPLETED");
  assertEquals(args.p_ids, { lalamove_corrida_id: "c1", lalamove_order_id: "L-1" });
  const dados = args.p_dados as Record<string, unknown>;
  assertEquals(dados.status, "COMPLETED");
  assertEquals(dados.status_anterior, "PICKED_UP");
  assertEquals(dados.motorista_id, "d1");
});

Deno.test("E284: corrida pedida pelo Loggi leva o loggi_corrida_id nos ids e o motorista so quando ha", async () => {
  const { client, rpcs } = fakeSupabase(true);
  await publicarCorridaStatus(client, {
    ...env,
    status: "ONGOING",
    status_anterior: "ASSIGNED",
    pedido_origem_id: "loggi-777",
    motorista_primeiro_nome: "Carlos",
    veiculo_placa: "ABC1D23",
  });
  const { args } = rpcs[0];
  assertEquals(args.p_ids, {
    lalamove_corrida_id: "c1",
    lalamove_order_id: "L-1",
    loggi_corrida_id: "loggi-777",
  });
  const dados = args.p_dados as Record<string, unknown>;
  assertEquals(dados.pedido_origem_id, "loggi-777");
  assertEquals(dados.motorista_primeiro_nome, "Carlos");
  assertEquals(dados.veiculo_placa, "ABC1D23");
});

Deno.test("E284: corrida nascida na tela nao leva dado de motorista no barramento", async () => {
  const { client, rpcs } = fakeSupabase(true);
  await publicarCorridaStatus(client, {
    ...env,
    status: "ONGOING",
    status_anterior: "ASSIGNED",
    motorista_primeiro_nome: null,
    veiculo_placa: null,
  });
  const { args } = rpcs[0];
  assertEquals(args.p_ids, { lalamove_corrida_id: "c1", lalamove_order_id: "L-1" });
  const dados = args.p_dados as Record<string, unknown>;
  assertEquals("motorista_primeiro_nome" in dados, false);
  assertEquals("veiculo_placa" in dados, false);
});

Deno.test("chave muda por estado e e estavel para o mesmo estado", () => {
  assertEquals(chaveCorridaStatus("c1", "PICKED_UP"), "lalamove:corrida:c1:PICKED_UP");
  assertEquals(chaveCorridaStatus("c1", "PICKED_UP"), chaveCorridaStatus("c1", "PICKED_UP"));
  assertEquals(chaveCorridaStatus("c1", "COMPLETED") === chaveCorridaStatus("c1", "PICKED_UP"), false);
});

Deno.test("COMPLETED publica tambem PICKED_UP (o Loggi nao recebe o evento do meio)", async () => {
  const { client, rpcs } = fakeSupabase(true);
  const r = await publicarTransicao(client, { ...env, de: "ON_GOING", para: "COMPLETED" });
  assertEquals(r.publicados, 2);
  assertEquals(rpcs.map((c) => (c.args.p_dados as Record<string, unknown>).status), ["PICKED_UP", "COMPLETED"]);
});

Deno.test("transicao para CANCELLED publica um evento so", async () => {
  const { client, rpcs } = fakeSupabase(true);
  const r = await publicarTransicao(client, { ...env, de: "PENDING", para: "CANCELLED" });
  assertEquals(r.publicados, 1);
  assertEquals(rpcs.length, 1);
});

Deno.test("falha da RPC vira contagem de falha com o motivo, sem lancar", async () => {
  const { client } = fakeSupabase(true, true);
  const r = await publicarTransicao(client, { ...env, de: "ON_GOING", para: "COMPLETED" });
  assertEquals(r.publicados, 0);
  assertEquals(r.falhas, 2);
  assertEquals(r.erro?.startsWith("eventos_publicar:"), true);
});

Deno.test("erro ao ler destinos tambem vira falha contada", async () => {
  const client = {
    from: () => {
      const q = { select: () => q, eq: () => q, or: () => q, limit: () => Promise.resolve({ data: null, error: { message: "sem rede" } }) };
      return q;
    },
    rpc: () => Promise.resolve({ error: null }),
  } as never;
  const r = await publicarTransicao(client, { ...env, de: "ON_GOING", para: "COMPLETED" });
  assertEquals(r.falhas, 2);
  assertEquals(r.erro, "destino: sem rede");
});