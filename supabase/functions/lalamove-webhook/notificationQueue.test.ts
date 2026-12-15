/**
 * AI-B19/DT-06 — notificacao do webhook deixa de ser fetch sincrono.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  descreverResultadoDaFila,
  enfileirarNotificacao,
  payloadDoJob,
} from "./notificationQueue.ts";

const AVISO = {
  alertId: 'alerta-1',
  type: 'DRIVER_ASSIGNED',
  severity: 'INFO',
  title: 'Motorista designado',
  message: 'O motorista foi designado para a coleta.',
  driverId: 'mot-1',
  orderId: 'ordem-1',
};

function fakeDb(resposta: { data?: unknown; error?: unknown }) {
  const chamadas: Array<{ fn: string; args: Record<string, unknown> }> = [];
  // deno-lint-ignore no-explicit-any
  const db: any = {
    rpc: (fn: string, args: Record<string, unknown>) => {
      chamadas.push({ fn, args });
      return Promise.resolve(resposta);
    },
  };
  return { db, chamadas };
}

Deno.test("enfileira a notificacao em vez de chamar a edge pela rede", async () => {
  const { db, chamadas } = fakeDb({ data: 'job-9' });
  const r = await enfileirarNotificacao(db, AVISO);
  assertEquals(r, { enfileirado: true, jobId: 'job-9' });
  assertEquals(chamadas.length, 1);
  assertEquals(chamadas[0].fn, 'add_job');
  assertEquals(chamadas[0].args.p_type, 'notification');
  assertEquals(chamadas[0].args.p_dedup_key, 'notification:alerta-1');
  assertEquals(chamadas[0].args.p_priority, 5);
  assertEquals((chamadas[0].args.p_payload as Record<string, unknown>).type, 'DRIVER_ASSIGNED');
});

Deno.test("destinatarios ad-hoc viajam no metadata.recipients", () => {
  const payload = payloadDoJob({
    ...AVISO,
    recipients: [{ role: 'supplier', channel: 'whatsapp', to: '+5511999999999' }],
  });
  assertEquals(payload.metadata, {
    recipients: [{ role: 'supplier', channel: 'whatsapp', to: '+5511999999999' }],
  });
});

Deno.test("sem destinatario nao inventa metadata", () => {
  assertEquals(payloadDoJob(AVISO).metadata, undefined);
});

Deno.test("falha da fila e relatada, nao engolida", async () => {
  const { db } = fakeDb({ error: { message: 'relation job_queue does not exist' } });
  const r = await enfileirarNotificacao(db, AVISO);
  assertEquals(r.enfileirado, false);
  assertEquals(descreverResultadoDaFila(r).includes('NAO enfileirada'), true);
});