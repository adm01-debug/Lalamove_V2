import assert from "node:assert/strict";
import { test } from "node:test";

import {
  compararComBaseline,
  respostasForaDoEnvelope,
} from "./edge-error-envelope-ratchet.mjs";

test("acusa resposta de erro no formato plano antigo", () => {
  const fora = respostasForaDoEnvelope(`
    if (!uid) {
      return jsonResponse({ error: "Unauthorized" }, 401, corsFor(req));
    }
  `);
  assert.equal(fora.length, 1);
  assert.match(fora[0].trecho, /Unauthorized/u);
});

test("nao acusa resposta construida com buildErrorBody", () => {
  assert.deepEqual(
    respostasForaDoEnvelope(`
      const corpo = buildErrorBody(ERROR_CODES.UNAUTHORIZED, "sem sessao", [], version);
      return new Response(JSON.stringify(corpo), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    `),
    [],
  );
});

test("nao acusa resposta construida com errorResponse", () => {
  assert.deepEqual(
    respostasForaDoEnvelope(`
      const contrato = validateContract(getSchema("x", version), corpo, version);
      if (!contrato.ok) return errorResponse(contrato, corsFor(req));
    `),
    [],
  );
});

test("ignora respostas de sucesso", () => {
  assert.deepEqual(
    respostasForaDoEnvelope(`
      return jsonResponse({ ok: true }, 200, corsFor(req));
      return new Response(null, { status: 204 });
      return json({ ok: true }, 201);
    `),
    [],
  );
});

test("pega tanto o status posicional quanto o status: literal", () => {
  const fora = respostasForaDoEnvelope(`
    if (bloqueado) return json({ error: "rate_limited" }, 429, version);
    return new Response(JSON.stringify({ error: "boom" }), { status: 500 });
  `);
  assert.equal(fora.length, 2);
  assert.deepEqual(fora.map((f) => f.linha), [2, 3]);
});

test("baseline: crescimento em uma edge e regressao", () => {
  const { regressoes, melhorias } = compararComBaseline(
    { "lalamove-api": 17 },
    { "lalamove-api": 16 },
  );
  assert.deepEqual(regressoes, [{ edge: "lalamove-api", permitido: 16, atual: 17 }]);
  assert.deepEqual(melhorias, []);
});

test("baseline: edge nova fora do envelope e regressao", () => {
  const { regressoes } = compararComBaseline({ "edge-nova": 1 }, {});
  assert.deepEqual(regressoes, [{ edge: "edge-nova", permitido: 0, atual: 1 }]);
});

test("baseline: queda e melhoria, nunca falha", () => {
  const { regressoes, melhorias } = compararComBaseline(
    { "geo-admin": 2 },
    { "geo-admin": 10 },
  );
  assert.deepEqual(regressoes, []);
  assert.deepEqual(melhorias, [{ edge: "geo-admin", permitido: 10, atual: 2 }]);
});

test("baseline: edge que saiu de vez conta como melhoria", () => {
  const { regressoes, melhorias } = compararComBaseline({}, { "login-guard": 2 });
  assert.deepEqual(regressoes, []);
  assert.deepEqual(melhorias, [{ edge: "login-guard", permitido: 2, atual: 0 }]);
});
