import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  CircuitoIntegracao,
  flagPermiteIntegracao,
  FLAGS_INTEGRACAO,
  integracaoAtiva,
  statusDeQueda,
} from "./resilienciaIntegracao.ts";

const relogio = () => {
  let agora = 1_000_000;
  return {
    agora: () => agora,
    avancar: (ms: number) => {
      agora += ms;
    },
  };
};

Deno.test("statusDeQueda: 5xx, 429 e rede contam; 4xx de cliente nao", () => {
  assertEquals(statusDeQueda(0), true);
  assertEquals(statusDeQueda(429), true);
  assertEquals(statusDeQueda(500), true);
  assertEquals(statusDeQueda(503), true);
  assertEquals(statusDeQueda(400), false);
  assertEquals(statusDeQueda(404), false);
  assertEquals(statusDeQueda(401), false);
  assertEquals(statusDeQueda(204), false);
});

Deno.test("circuito fecha com falhas isoladas e abre apos o limite", () => {
  const t = relogio();
  const c = new CircuitoIntegracao({
    nome: "teste",
    limiteFalhas: 3,
    cooldownMs: 30_000,
    agora: t.agora,
  });
  assertEquals(c.decisao().estado, "fechado");
  c.registrarFalha(503);
  c.registrarSucesso();
  c.registrarFalha(503);
  c.registrarFalha(503);
  assertEquals(c.decisao().permitido, true);
  assertEquals(c.registrarFalha(503).abertoAgora, true);
  const d = c.decisao();
  assertEquals(d.permitido, false);
  assertEquals(d.estado, "aberto");
  assertEquals(d.esperaMs, 30_000);
});

Deno.test("circuito aberto bloqueia chamadas ate o cooldown", () => {
  const t = relogio();
  const c = new CircuitoIntegracao({
    nome: "teste",
    limiteFalhas: 2,
    cooldownMs: 10_000,
    agora: t.agora,
  });
  c.registrarFalha(500);
  c.registrarFalha(500);
  t.avancar(9_999);
  assertEquals(c.decisao().permitido, false);
  t.avancar(1);
  assertEquals(c.decisao().estado, "meia_abertura");
  assertEquals(c.decisao().permitido, true);
});

Deno.test("meia-abertura com sucesso fecha; com falha reabre por outro cooldown", () => {
  const t = relogio();
  const c = new CircuitoIntegracao({
    nome: "teste",
    limiteFalhas: 1,
    cooldownMs: 5_000,
    agora: t.agora,
  });
  c.registrarFalha(503);
  t.avancar(5_000);
  assertEquals(c.decisao().estado, "meia_abertura");
  c.registrarSucesso();
  assertEquals(c.decisao().estado, "fechado");

  c.registrarFalha(503);
  t.avancar(5_000);
  assertEquals(c.decisao().estado, "meia_abertura");
  assertEquals(c.registrarFalha(503).abertoAgora, true);
  assertEquals(c.decisao().estado, "aberto");
  assertEquals(c.decisao().esperaMs, 5_000);
});

Deno.test("erro de cliente (404/400) nao abre o circuito", () => {
  const t = relogio();
  const c = new CircuitoIntegracao({
    nome: "teste",
    limiteFalhas: 2,
    agora: t.agora,
  });
  c.registrarFalha(404);
  c.registrarFalha(400);
  c.registrarFalha(401);
  assertEquals(c.falhas, 0);
  assertEquals(c.decisao().estado, "fechado");
});

Deno.test("flag ausente ou erro de leitura mantem a integracao ligada", () => {
  assertEquals(flagPermiteIntegracao(null, null), true);
  assertEquals(flagPermiteIntegracao(null, { message: "network" }), true);
  assertEquals(flagPermiteIntegracao({ is_enabled: true }, null), true);
  assertEquals(flagPermiteIntegracao({ is_enabled: null }, null), true);
});

Deno.test("flag desligada mata a integracao", async () => {
  assertEquals(flagPermiteIntegracao({ is_enabled: false }, null), false);
  const leitor = {
    from: (tabela: string) => {
      assertEquals(tabela, "feature_flags");
      return {
        select: () => ({
          eq: (coluna: string, valor: string) => {
            assertEquals(coluna, "name");
            assertEquals(valor, FLAGS_INTEGRACAO.lalamove);
            return {
              maybeSingle: () =>
                Promise.resolve({ data: { is_enabled: false }, error: null }),
            };
          },
        }),
      };
    },
  };
  assertEquals(await integracaoAtiva(leitor, FLAGS_INTEGRACAO.lalamove), false);
});

Deno.test("leitura que lanca excecao nao desliga a integracao", async () => {
  const leitor = {
    from: () => {
      throw new Error("db fora");
    },
  };
  assertEquals(
    await integracaoAtiva(leitor as never, FLAGS_INTEGRACAO.zapp),
    true,
  );
});
