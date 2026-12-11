import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { createComteleChannel, createZenviaChannel } from "../_shared/channels/sms.ts";
import { deliveryReportToWrite } from "./convert.ts";

const QUANDO = "2026-12-09T15:00:00.000Z";

Deno.test("DLR entregue do Comtele vira status delivered", () => {
  const canal = createComteleChannel({ apiKey: "k", sender: "Promo" });
  const report = canal.parseDeliveryReport({
    type: "sms.status",
    data: { id: "comtele-123", status: "entregue", receiver: "5541998887777" },
  });
  const write = deliveryReportToWrite(report, QUANDO);
  assertEquals(write.ignore, false);
  assertEquals(write.status, "delivered");
  assertEquals(write.providerMessageId, "comtele-123");
  assertEquals(write.occurredAt, QUANDO);
  assertEquals(write.errorCode, null);
});

Deno.test("DLR entregue do Zenvia (codigo 400) vira status delivered", () => {
  const canal = createZenviaChannel({ apiKey: "k", sender: "Promo" });
  const report = canal.parseDeliveryReport({ id: "zenvia-9", messageStatus: { code: 400 } });
  const write = deliveryReportToWrite(report, QUANDO);
  assertEquals(write.ignore, false);
  assertEquals(write.status, "delivered");
  assertEquals(write.providerMessageId, "zenvia-9");
});

Deno.test("falha leva codigo de erro em vez de status vazio", () => {
  const write = deliveryReportToWrite({ providerId: "x1", status: "failed" }, QUANDO);
  assertEquals(write.status, "failed");
  assertEquals(write.errorCode, "sms_provider_failed");
});

Deno.test("status desconhecido e ignorado: webhook responde 2xx e o provedor nao reenvia", () => {
  const canal = createZenviaChannel({ apiKey: "k", sender: "Promo" });
  const report = canal.parseDeliveryReport({ id: "zenvia-9", messageStatus: { code: 999 } });
  const write = deliveryReportToWrite(report, QUANDO);
  assertEquals(write.ignore, true);
  assertEquals(write.ignoreReason, "status_desconhecido");
  assertEquals(write.status, null);
});

Deno.test("DLR sem id do provedor e ignorado em vez de criar linha orfa", () => {
  const write = deliveryReportToWrite({ status: "delivered" }, QUANDO);
  assertEquals(write.ignore, true);
  assertEquals(write.ignoreReason, "sem_provider_id");
});

Deno.test("payload nao reconhecido pelo provedor e ignorado", () => {
  const write = deliveryReportToWrite(null, QUANDO);
  assertEquals(write.ignore, true);
  assertEquals(write.ignoreReason, "payload_nao_reconhecido");
});