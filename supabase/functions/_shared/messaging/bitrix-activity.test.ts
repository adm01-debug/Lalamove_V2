import { assert, assertEquals, assertFalse } from "jsr:@std/assert@1";
import {
  humanizarCodigo,
  LIMITE_PREVIA,
  planejarAtividadeMensagem,
  TIPO_MENSAGEM_ENVIADA,
  TIPO_MENSAGEM_RECEBIDA,
} from "./bitrix-activity.ts";

const ENVIADA = {
  direction: "outbound",
  channel: "whatsapp",
  event: "DRIVER_ASSIGNED",
  role: "driver",
  status: "sent",
  template_key: "driver_assigned_v1",
  body_preview: "Ola! Voce foi designado para o pedido 123.",
  error_code: null,
} as const;

Deno.test("evento vira texto legivel e codigo desconhecido nao quebra", () => {
  assertEquals(humanizarCodigo("DRIVER_CONFIRMATION_DUE"), "driver confirmation due");
  assertEquals(humanizarCodigo("__"), "evento sem nome");
  assertEquals(humanizarCodigo(""), "evento sem nome");
});

Deno.test("mensagem enviada vira atividade de envio com destinatario e previa", () => {
  const plano = planejarAtividadeMensagem(ENVIADA);
  assertEquals(plano.activity_type, TIPO_MENSAGEM_ENVIADA);
  assertEquals(plano.subject, "Mensagem enviada · driver assigned");
  assert(plano.description.includes("Canal: WhatsApp"));
  assert(plano.description.includes("Destinatario: motorista"));
  assert(plano.description.includes("Modelo: driver_assigned_v1"));
  assert(plano.description.includes("Previa: \"Ola! Voce foi designado"));
});

Deno.test("mensagem recebida vira resposta recebida e nunca leva selo de falha", () => {
  const plano = planejarAtividadeMensagem({
    ...ENVIADA,
    direction: "inbound",
    status: "read",
    template_key: null,
    error_code: null,
  });
  assertEquals(plano.activity_type, TIPO_MENSAGEM_RECEBIDA);
  assertEquals(plano.subject, "Resposta recebida · driver assigned");
  assertFalse(plano.description.includes("Modelo:"));
});

Deno.test("status sem entrega aparece no assunto com o codigo do erro", () => {
  const plano = planejarAtividadeMensagem({
    ...ENVIADA,
    status: "uncertain",
    error_code: "ZAPP_TIMEOUT",
  });
  assertEquals(plano.subject, "Mensagem enviada · driver assigned (falhou: ZAPP_TIMEOUT)");
  assert(plano.description.includes("Codigo do erro: ZAPP_TIMEOUT"));
});

Deno.test("status sem entrega e sem codigo ainda avisa no assunto", () => {
  const plano = planejarAtividadeMensagem({ ...ENVIADA, status: "expired", error_code: null });
  assertEquals(plano.subject, "Mensagem enviada · driver assigned (expired)");
});

Deno.test("canal e papel fora do mapa caem no valor cru", () => {
  const plano = planejarAtividadeMensagem({
    ...ENVIADA,
    channel: "telegram",
    role: "shipper",
  });
  assert(plano.description.includes("Canal: telegram"));
  assert(plano.description.includes("Destinatario: shipper"));
});

Deno.test("previa longa e cortada com reticulo", () => {
  const plano = planejarAtividadeMensagem({
    ...ENVIADA,
    body_preview: "a".repeat(LIMITE_PREVIA * 2),
  });
  const linha = plano.description.split("\n").find((l) => l.startsWith("Previa:")) ?? "";
  assertEquals(linha.includes("…"), true);
  assert(linha.length <= LIMITE_PREVIA + 16);
});

Deno.test("sem previa nao gera linha vazia de previa", () => {
  const plano = planejarAtividadeMensagem({ ...ENVIADA, body_preview: null });
  assertFalse(plano.description.includes("Previa:"));
  assertFalse(plano.description.endsWith("\n"));
});