/**
 * Item 840 — `getDriver` e a unica fonte de posicao real do motorista e a
 * coordenada era descartada. Estes testes cobrem a gravacao em `active_tracking`.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { upsertDriverPosition } from "./driverPosition.ts";

type Chamada = { tabela: string; op: string; payload?: unknown; filtro?: [string, unknown] };

function fakeDb(opts: {
  tracking?: Record<string, unknown> | null;
  pedido?: Record<string, unknown> | null;
  erro?: { message: string } | null;
}) {
  const chamadas: Chamada[] = [];
  // deno-lint-ignore no-explicit-any
  const db: any = {
    from(tabela: string) {
      const registro: Chamada = { tabela, op: '' };
      chamadas.push(registro);
      const builder: any = {
        select: () => builder,
        eq: (coluna: string, valor: unknown) => {
          registro.filtro = [coluna, valor];
          return builder;
        },
        maybeSingle: async () => ({
          data: tabela === 'active_tracking' ? opts.tracking ?? null : opts.pedido ?? null,
          error: null,
        }),
        insert: (payload: unknown) => {
          registro.op = 'insert';
          registro.payload = payload;
          return Promise.resolve({ error: opts.erro ?? null });
        },
        update: (payload: unknown) => {
          registro.op = 'update';
          registro.payload = payload;
          return builder;
        },
        then: (resolve: (v: unknown) => unknown) =>
          Promise.resolve({ error: opts.erro ?? null }).then(resolve),
      };
      return builder;
    },
  };
  return { db, chamadas };
}

const POS = {
  orderUuid: 'ordem-1',
  lalamoveOrderId: 'LALA-1',
  driverId: 'mot-1',
  latitude: -23.55,
  longitude: -46.63,
  heading: 180,
  speed: 12,
  source: 'get-driver',
};

Deno.test("grava a posicao do motorista no rastreio do pedido", async () => {
  const { db, chamadas } = fakeDb({ tracking: { id: 'trk-1', tracking_ended_at: null } });
  const gravou = await upsertDriverPosition(db, POS, new Date('2026-12-15T10:00:00Z'));
  assertEquals(gravou, true);
  const update = chamadas.find((c) => c.op === 'update');
  assertEquals(update?.tabela, 'active_tracking');
  assertEquals(update?.payload, {
    order_id: 'ordem-1',
    driver_id: 'mot-1',
    current_latitude: -23.55,
    current_longitude: -46.63,
    last_updated: '2026-12-15T10:00:00.000Z',
    tracking_status: 'ACTIVE',
    heading: 180,
    speed: 12,
  });
});

Deno.test("abre o rastreio quando o pedido ainda nao tem linha em active_tracking", async () => {
  const { db, chamadas } = fakeDb({ tracking: null });
  const gravou = await upsertDriverPosition(db, POS, new Date('2026-12-15T10:00:00Z'));
  assertEquals(gravou, true);
  const insert = chamadas.find((c) => c.op === 'insert');
  assertEquals(insert?.tabela, 'active_tracking');
  assertEquals((insert?.payload as Record<string, unknown>).tracking_started_at, '2026-12-15T10:00:00.000Z');
  assertEquals((insert?.payload as Record<string, unknown>).current_latitude, -23.55);
});

Deno.test("sem coordenada nao escreve nada — nao apaga a ultima posicao boa", async () => {
  const { db, chamadas } = fakeDb({ tracking: { id: 'trk-1', tracking_ended_at: null } });
  const gravou = await upsertDriverPosition(db, { ...POS, latitude: null });
  assertEquals(gravou, false);
  assertEquals(chamadas.filter((c) => c.op === 'insert' || c.op === 'update').length, 0);
});

Deno.test("rastreio encerrado nao recebe posicao nova", async () => {
  const { db, chamadas } = fakeDb({
    tracking: { id: 'trk-1', tracking_ended_at: '2026-12-15T09:00:00Z' },
  });
  const gravou = await upsertDriverPosition(db, POS);
  assertEquals(gravou, false);
  assertEquals(chamadas.filter((c) => c.op === 'update').length, 0);
});

Deno.test("sem UUID do pedido, busca pelo id da Lalamove", async () => {
  const { db, chamadas } = fakeDb({
    pedido: { id: 'ordem-9', driver_id: 'mot-9' },
    tracking: { id: 'trk-9', tracking_ended_at: null },
  });
  const gravou = await upsertDriverPosition(db, { ...POS, orderUuid: null, driverId: null });
  assertEquals(gravou, true);
  assertEquals(chamadas[0].tabela, 'lalamove_orders');
  const update = chamadas.find((c) => c.op === 'update');
  assertEquals((update?.payload as Record<string, unknown>).driver_id, 'mot-9');
  assertEquals((update?.payload as Record<string, unknown>).order_id, 'ordem-9');
});

Deno.test("pedido inexistente nao grava posicao orfa", async () => {
  const { db } = fakeDb({ pedido: null });
  const gravou = await upsertDriverPosition(db, { ...POS, orderUuid: null });
  assertEquals(gravou, false);
});