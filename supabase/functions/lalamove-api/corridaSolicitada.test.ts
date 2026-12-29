/** Corrida pedida pelo Loggi: quando chama, quando devolve e quando espera uma pessoa. Nada sai da maquina. */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  chamarCorridaSolicitada,
  type CorridaSolicitada,
  type Dependencias,
  enderecoDaParada,
  servicoDoVeiculo,
  telefoneInternacional,
} from "./corridaSolicitada.ts";

const parada = (ordem: number, papel: "coleta" | "entrega") => ({
  ordem, papel, local_nome: `Local ${ordem}`, contato_nome: "Contato", contato_telefone: "1100000000",
  logradouro: "Rua A", numero: "10", bairro: "Bras", cidade: "Sao Paulo", uf: "SP", cep: "03000000",
});
const CORRIDA: CorridaSolicitada = {
  id: "c1", loggi_corrida_id: "L1", paradas: [parada(2, "entrega"), parada(1, "coleta")], veiculo: "utilitario", volumes: 3, peso_kg: 18.5,
  valor_maximo: 150, retirar_a_partir_de: null,
};
const cotacao = (total: string) => ({
  status: 201, corpo: { data: { data: { quotationId: "q1", priceBreakdown: { total }, stops: [{ stopId: "s1" }, { stopId: "s2" }] } } },
});

function cenario(muda: Partial<CorridaSolicitada> = {}, dep: Partial<Dependencias> = {}) {
  let livre = true;
  const gravados: Record<string, unknown>[] = [], cotados: Record<string, unknown>[] = [], chamados: Record<string, unknown>[] = [];
  const base: Dependencias = {
    reservar: () => {
      const r = livre ? { ...CORRIDA, ...muda } : null;
      livre = false;
      return Promise.resolve(r);
    },
    tetoSemAprovacao: () => Promise.resolve(150),
    cotar: () => Promise.resolve(cotacao("48.90")),
    chamar: () => Promise.resolve({ status: 200, corpo: { data: { data: { orderId: "O1" } } } }),
    gravar: (_id, c) => (gravados.push(c), Promise.resolve()),
  };
  const usar = { ...base, ...dep };
  const deps: Dependencias = {
    ...usar,
    cotar: (c) => (cotados.push(c), usar.cotar(c)),
    chamar: (c) => (chamados.push(c), usar.chamar(c)),
  };
  return { deps, gravados, cotados, chamados, rodar: () => chamarCorridaSolicitada("c1", deps) };
}

Deno.test("dentro do teto: chama uma vez, na ordem das paradas, com o id da corrida", async () => {
  const c = cenario();
  assertEquals(await c.rodar(), { situacao: "chamada", preco: 48.9, lalamoveId: "O1" });
  assertEquals(c.cotados[0].serviceType, "UV_FIORINO");
  assertEquals((c.chamados[0].sender as { stopId: string; phone: string }), { stopId: "s1", name: "Contato", phone: "+551100000000" } as never);
  assertEquals((c.chamados[0].metadata as Record<string, string>).corridaSolicitadaId, "c1");
  assertEquals(c.gravados.at(-1)?.situacao, "chamada");
});

Deno.test("dois ao mesmo tempo: so um chama", async () => {
  const c = cenario();
  const r = await Promise.all([c.rodar(), c.rodar()]);
  assertEquals(r.map((x) => x.situacao).sort(), ["chamada", "indisponivel"]);
  assertEquals(c.chamados.length, 1);
});

Deno.test("preco igual ao teto chama; um centavo acima devolve sem contratar", async () => {
  const igual = cenario({}, { cotar: () => Promise.resolve(cotacao("150.00")) });
  assertEquals((await igual.rodar()).situacao, "chamada");
  const acima = cenario({}, { cotar: () => Promise.resolve(cotacao("150.01")) });
  assertEquals(await acima.rodar(), { situacao: "devolvida", motivo: "acima_do_valor_maximo", preco: 150.01 });
  assertEquals(acima.chamados.length, 0);
});

Deno.test("sem valor maximo vale o teto sem aprovacao", async () => {
  const c = cenario({ valor_maximo: null }, { cotar: () => Promise.resolve(cotacao("150.01")) });
  assertEquals((await c.rodar()).situacao, "devolvida");
  assertEquals(c.chamados.length, 0);
});

Deno.test("sem veiculo ou sem contato: espera uma pessoa e nem cota", async () => {
  for (const [muda, motivo] of [
    [{ veiculo: null }, "sem_veiculo"],
    [{ veiculo: "toString" }, "sem_veiculo"],
    [{ paradas: [parada(1, "coleta"), { ...parada(2, "entrega"), contato_telefone: "123" }] }, "sem_contato"],
  ] as const) {
    const c = cenario(muda as Partial<CorridaSolicitada>);
    assertEquals(await c.rodar(), { situacao: "conferir", motivo });
    assertEquals([c.cotados.length, c.chamados.length], [0, 0]);
  }
});

Deno.test("cotacao recusada: endereco e veiculo voltam ao Loggi; o resto espera uma pessoa", async () => {
  for (const [status, error, espera] of [
    [422, "ERR_OUT_OF_SERVICE_AREA", { situacao: "devolvida", motivo: "endereco_nao_localizado" }],
    [422, "ERR_INVALID_SERVICE_TYPE", { situacao: "devolvida", motivo: "sem_veiculo_para_o_trecho" }],
    [422, "outra coisa", { situacao: "conferir", motivo: "cotacao_recusada" }],
    [503, "circuito aberto", { situacao: "conferir", motivo: "lalamove_indisponivel" }],
  ] as const) {
    const c = cenario({}, { cotar: () => Promise.resolve({ status, corpo: { error } }) });
    assertEquals(await c.rodar(), espera as never, error);
    assertEquals(c.chamados.length, 0);
  }
});

Deno.test("chamada sem resposta: nao tenta de novo e fica para conferir no aplicativo", async () => {
  for (const chamar of [() => Promise.reject(new Error("tempo esgotado")), () => Promise.resolve({ status: 500, corpo: { error: "x" } })]) {
    const c = cenario({}, { chamar });
    assertEquals(await c.rodar(), { situacao: "chamando", motivo: "sem_resposta_da_chamada" });
    assertEquals(c.gravados.some((g) => "situacao" in g), false);
    assertEquals((await c.rodar()).situacao, "indisponivel");
    assertEquals(c.chamados.length, 1);
  }
});

Deno.test("recusa clara volta para conferir; corrida paga sem gravar conta como chamada", async () => {
  const recusada = cenario({}, { chamar: () => Promise.resolve({ status: 422, corpo: { error: "x", attempts: 1 } }) });
  assertEquals(await recusada.rodar(), { situacao: "conferir", motivo: "chamada_recusada" });
  const desligada = cenario({}, { chamar: () => Promise.resolve({ status: 503, corpo: { error: "x", attempts: 0 } }) });
  assertEquals(await desligada.rodar(), { situacao: "conferir", motivo: "lalamove_indisponivel" });
  const paga = cenario({}, { chamar: () => Promise.resolve({ status: 500, corpo: { code: "ORDER_NOT_PERSISTED", orderId: "O9" } }) });
  assertEquals(await paga.rodar(), { situacao: "chamada", preco: 48.9, lalamoveId: "O9" });
});

Deno.test("endereco, veiculo e telefone", () => {
  assertEquals(enderecoDaParada({ ...parada(1, "coleta"), complemento: "Galpao 2" }), "Rua A, 10, Galpao 2 - Bras, Sao Paulo - SP, 03000000");
  assertEquals([servicoDoVeiculo("moto"), servicoDoVeiculo("van"), servicoDoVeiculo(null)], ["LALAGO", "VAN", null]);
  assertEquals(["1100000000", "011900000000", "5511900000000", "(11) 90000-0000", "123", undefined].map(telefoneInternacional),
    ["+551100000000", "+5511900000000", "+5511900000000", "+5511900000000", null, null]);
});
