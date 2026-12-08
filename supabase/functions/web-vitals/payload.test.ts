// Testes da normalizacao do beacon de Web Vitals (etapa 100).

import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  criarLimitador,
  linhaDaMetrica,
  normalizarPagina,
  type MetricaVital,
} from "./payload.ts";

const metricaBase: MetricaVital = {
  name: "LCP",
  value: 2100.5,
  rating: "good",
  id: "v5-1234567890123-1",
  delta: 2100.5,
  navigationType: "navigate",
  page: "/orders",
  connection: "4g",
};

Deno.test("normalizarPagina remove query string e fragmento", () => {
  assertEquals(normalizarPagina("/orders?status=STOP#topo"), "/orders");
  assertEquals(normalizarPagina("/approvals?tab=1"), "/approvals");
});

Deno.test("normalizarPagina prefixa barra e trata vazio", () => {
  assertEquals(normalizarPagina("orders"), "/orders");
  assertEquals(normalizarPagina(""), "/");
  assertEquals(normalizarPagina("?x=1"), "/");
});

Deno.test("normalizarPagina limita o tamanho", () => {
  const longa = "/" + "a".repeat(400);
  assertEquals(normalizarPagina(longa).length, 200);
});

Deno.test("linhaDaMetrica mapeia campo a campo", () => {
  assertEquals(linhaDaMetrica(metricaBase), {
    metric: "LCP",
    value: 2100.5,
    rating: "good",
    metric_id: "v5-1234567890123-1",
    delta: 2100.5,
    navigation_type: "navigate",
    page: "/orders",
    connection: "4g",
  });
});

Deno.test("linhaDaMetrica zera opcionais ausentes", () => {
  const linha = linhaDaMetrica({
    ...metricaBase,
    delta: undefined,
    navigationType: undefined,
    connection: undefined,
  });
  assertEquals(linha.delta, null);
  assertEquals(linha.navigation_type, null);
  assertEquals(linha.connection, null);
});

Deno.test("linhaDaMetrica corta campos longos", () => {
  const linha = linhaDaMetrica({
    ...metricaBase,
    id: "i".repeat(200),
    connection: "c".repeat(200),
    navigationType: "n".repeat(200),
  });
  assertEquals(linha.metric_id.length, 64);
  assertEquals(linha.connection?.length, 40);
  assertEquals(linha.navigation_type?.length, 32);
});

Deno.test("limitador libera ate o maximo e bloqueia depois", () => {
  const aceitar = criarLimitador(2, 60_000);
  const t = 1_000_000;
  assert(aceitar("1.2.3.4", t));
  assert(aceitar("1.2.3.4", t + 10));
  assertEquals(aceitar("1.2.3.4", t + 20), false);
  assert(aceitar("5.6.7.8", t + 20));
});

Deno.test("limitador volta a liberar depois da janela", () => {
  const aceitar = criarLimitador(1, 1_000);
  assert(aceitar("1.2.3.4", 0));
  assertEquals(aceitar("1.2.3.4", 500), false);
  assert(aceitar("1.2.3.4", 1_001));
});
