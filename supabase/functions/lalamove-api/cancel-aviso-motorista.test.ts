﻿// Etapa: item 843 da auditoria de 14/12 — cancelar o pedido pelo painel nao
// avisava o motorista. Ele seguia para uma coleta que nao existia mais e so
// descobria na portaria. O aviso agora sai pelo motor de mensageria
// (ORDER_CANCELLED ja tem template de motorista no banco) e o painel passa a
// registrar alerta no sucesso, nao so quando o Update falha.
import { assert } from "https://deno.land/std@0.224.0/assert/mod.ts";

const fonte = await Deno.readTextFile(
  new URL("./index.ts", import.meta.url),
);

const inicioCancel = fonte.indexOf("case 'cancel': {");
const fimCancel = fonte.indexOf("case 'priority-fee': {");

function assertBlocoCancelamento() {
  assert(inicioCancel > 0, "o case 'cancel' sumiu do lalamove-api");
  assert(fimCancel > inicioCancel, "a ordem dos cases mudou: 'priority-fee' deveria vir depois de 'cancel'");
}

Deno.test("index.ts: cancelamento usa o motor de mensageria, nao um fetch solto", () => {
  assert(
    fonte.includes('from "../_shared/messaging/notify-driver.ts"'),
    "import de notifyDriver removido: o aviso ao motorista volta a nao existir",
  );
});

Deno.test("cancelamento: avisa o motorista com ORDER_CANCELLED", () => {
  assertBlocoCancelamento();
  const bloco = fonte.slice(inicioCancel, fimCancel);
  assert(
    bloco.includes("event: 'ORDER_CANCELLED'"),
    "o cancelamento deixou de emitir ORDER_CANCELLED ao motorista",
  );
});

Deno.test("cancelamento: sem driver_id nao chama o motor de mensageria", () => {
  assertBlocoCancelamento();
  const bloco = fonte.slice(inicioCancel, fimCancel);
  const guarda = bloco.indexOf("if (motoristaId)");
  const chamada = bloco.indexOf("await notifyDriver(");
  assert(guarda > 0, "a guarda de driver_id sumiu: pedido sem motorista tentaria avisar ninguem");
  assert(chamada > guarda, "notifyDriver precisa ficar dentro da guarda de driver_id");
});

Deno.test("cancelamento: aviso so depois do Update ter dado certo", () => {
  assertBlocoCancelamento();
  const bloco = fonte.slice(inicioCancel, fimCancel);
  // O aviso fica DEPOIS do if (cancelUpdateError) e fora dele: no ramo de
  // falha o pedido ja foi cancelado na Lalamove e o alerta CRITICO cobre o
  // caso; o aviso normal e exclusivo do caminho de sucesso.
  const fimBlocoUpdate = bloco.indexOf("if (cancelUpdateError) {");
  const chamada = bloco.indexOf("await notifyDriver(");
  assert(fimBlocoUpdate > 0, "o ramo de falha do cancelUpdateError sumiu");
  assert(
    chamada > fimBlocoUpdate,
    "o aviso ao motorista precisa sair depois do if (cancelUpdateError), e nao dentro dele",
  );
});

Deno.test("cancelamento: sucesso registra alerta WARNING", () => {
  assertBlocoCancelamento();
  const bloco = fonte.slice(inicioCancel, fimCancel);
  assert(
    bloco.includes("severity: 'WARNING'") && bloco.includes("title: 'Pedido cancelado pelo painel'"),
    "o alerta do cancelamento bem-sucedido sumiu: o painel volta a nao avisar ninguem",
  );
});