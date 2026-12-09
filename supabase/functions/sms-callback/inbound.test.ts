/**
 * Etapa 127: a resposta por SMS precisa virar a MESMA escrita de ledger que a
 * resposta por WhatsApp, com canal e provedor certos. O que erra caro aqui é
 * gravar canal errado (a aba Comunicação mostra WhatsApp para um SMS) ou aceitar
 * resposta sem remetente (opt-out aplicado no telefone errado).
 */

import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { inboundToWrite } from "./inbound.ts";

const HORA = "2026-12-09T12:00:00.000Z";

Deno.test("resposta de SMS vira inbound com canal sms e provedor do canal", () => {
  const write = inboundToWrite(
    { from: "5541999997777", text: "1", providerId: "abc-1" },
    "comtele",
    HORA,
  );
  assertEquals(write.ignore, false);
  assertEquals(write.kind, "inbound");
  assertEquals(write.channel, "sms");
  assertEquals(write.provider, "comtele");
  assertEquals(write.providerMessageId, "abc-1");
  assertEquals(write.bodyPreview, "1");
  assertEquals(write.occurredAt, HORA);
  assertEquals(write.inbound?.text, "1");
});

Deno.test("inbound com acento mantem o texto cru: quem normaliza e classifyInbound", () => {
  const write = inboundToWrite(
    { from: "5541999997777", text: "Nao consigo chegar, pneu furou" },
    "zenvia",
    HORA,
  );
  assertEquals(write.inbound?.text, "Nao consigo chegar, pneu furou");
});

Deno.test("opt-out por SMS (SAIR) passa adiante como texto: o efeito e da etapa 114", () => {
  const write = inboundToWrite({ from: "5541999997777", text: "SAIR" }, "comtele", HORA);
  assertEquals(write.ignore, false);
  assertEquals(write.inbound?.text, "SAIR");
});

Deno.test("payload que nao e resposta e ignorado", () => {
  const write = inboundToWrite(null, "comtele", HORA);
  assertEquals(write.ignore, true);
  assertEquals(write.ignoreReason, "payload_nao_reconhecido");
});

Deno.test("resposta sem texto e ignorada", () => {
  const write = inboundToWrite({ from: "5541999997777", text: "   " }, "comtele", HORA);
  assertEquals(write.ignore, true);
  assertEquals(write.ignoreReason, "resposta_vazia");
});

Deno.test("resposta sem remetente e ignorada", () => {
  const write = inboundToWrite({ from: "", text: "1" }, "comtele", HORA);
  assertEquals(write.ignore, true);
  assertEquals(write.ignoreReason, "sem_remetente");
});

Deno.test("texto longo e cortado na previa do ledger", () => {
  const longo = "a".repeat(400);
  const write = inboundToWrite({ from: "5541999997777", text: longo }, "zenvia", HORA);
  assertEquals(write.bodyPreview?.length, 280);
  assertEquals(write.inbound?.text?.length, 400);
});