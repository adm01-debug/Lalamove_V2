import assert from "node:assert/strict";
import test from "node:test";

import { comparar, declaradosNoExemplo } from "./check-env-example.mjs";

test("variavel comentada no exemplo conta como documentada", () => {
  const declarados = declaradosNoExemplo(
    ["VITE_ATIVA=x", "# VITE_OPCIONAL=y", "#VITE_COLADA=z"].join("\n"),
  );
  assert.deepEqual([...declarados].sort(), ["VITE_ATIVA", "VITE_COLADA", "VITE_OPCIONAL"]);
});

test("so a linha de atribuicao conta (comentario de texto nao)", () => {
  const declarados = declaradosNoExemplo(
    ["# o front le VITE_X quando existe", "VITE_Y=1"].join("\n"),
  );
  assert.deepEqual([...declarados], ["VITE_Y"]);
});

test("variavel usada e ausente do exemplo e acusada", () => {
  const { faltandoNoExemplo, sobrandoNoExemplo } = comparar(
    new Set(["VITE_A", "VITE_FALTA"]),
    new Set(["VITE_A"]),
  );
  assert.deepEqual(faltandoNoExemplo, ["VITE_FALTA"]);
  assert.deepEqual(sobrandoNoExemplo, []);
});

test("variavel no exemplo que ninguem le e acusada", () => {
  const { faltandoNoExemplo, sobrandoNoExemplo } = comparar(
    new Set(["VITE_A"]),
    new Set(["VITE_A", "VITE_PESO_MORTO"]),
  );
  assert.deepEqual(faltandoNoExemplo, []);
  assert.deepEqual(sobrandoNoExemplo, ["VITE_PESO_MORTO"]);
});

test("lados iguais nao geram problema", () => {
  const { faltandoNoExemplo, sobrandoNoExemplo } = comparar(
    new Set(["VITE_A", "VITE_B"]),
    new Set(["VITE_B", "VITE_A"]),
  );
  assert.deepEqual(faltandoNoExemplo, []);
  assert.deepEqual(sobrandoNoExemplo, []);
});
