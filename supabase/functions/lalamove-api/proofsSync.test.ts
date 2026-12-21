import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  montarPatchProva,
  persistStopProofs,
  podStatusDoSync,
  popStatusDoSync,
  provasDosStops,
} from "./proofsSync.ts";

type Row = Record<string, unknown>;

function fakeSupabase(opts: {
  paradas: Array<{ id: string; stop_index: number }>;
  provas?: Row[];
  erroUpsert?: { message: string } | null;
}) {
  const upserts: Row[] = [];
  const client = {
    from(table: string) {
      return {
        select(_cols: string) {
          const filtro: { kind: string; val: unknown } = { kind: "", val: null };
          const builder = {
            eq(_col: string, val: unknown) {
              filtro.kind = "eq";
              filtro.val = val;
              return builder;
            },
            in(_col: string, vals: unknown[]) {
              filtro.kind = "in";
              filtro.val = vals;
              return builder;
            },
            then(
              resolve: (v: { data: unknown; error: unknown }) => void,
            ) {
              if (table === "lalamove_stops") {
                resolve({ data: opts.paradas.filter((p) => p.stop_index !== undefined), error: null });
              } else {
                const ids = (filtro.kind === "in" ? (filtro.val as string[]) : []);
                resolve({
                  data: (opts.provas ?? []).filter((p) => ids.includes(String(p.stop_id))),
                  error: null,
                });
              }
            },
          };
          return builder;
        },
        upsert(row: Row) {
          upserts.push(row);
          return Promise.resolve({ error: opts.erroUpsert ?? null });
        },
      };
    },
  };
  return { client, upserts };
}

Deno.test("podStatusDoSync normaliza status POD da Lalamove v3", () => {
  assertEquals(podStatusDoSync("PENDING"), "pending");
  assertEquals(podStatusDoSync("DELIVERED"), "delivered");
  assertEquals(podStatusDoSync("SIGNED"), "delivered");
  assertEquals(podStatusDoSync("FAILED"), "failed");
  assertEquals(podStatusDoSync("NOT_REQUIRED"), "NOT_REQUIRED");
  assertEquals(podStatusDoSync("Not Applicable"), "NOT_REQUIRED");
  assertEquals(podStatusDoSync("QUALQUER"), null);
  assertEquals(podStatusDoSync(undefined), null);
});

Deno.test("popStatusDoSync normaliza status POP e ignora valor desconhecido", () => {
  assertEquals(popStatusDoSync("PICKED_UP"), "picked_up");
  assertEquals(popStatusDoSync("FAILED"), "failed");
  assertEquals(popStatusDoSync("x"), null);
});

Deno.test("provasDosStops le stops[].POD.status e delivery_code do GET do pedido", () => {
  const provas = provasDosStops([
    { address: "coleta" },
    { address: "entrega", POD: { status: "DELIVERED" }, delivery_code: { value: "1234", status: "RECEIVED" } },
  ]);
  assertEquals(provas.length, 1);
  assertEquals(provas[0], {
    stopIndex: 1,
    podStatus: "delivered",
    popStatus: null,
    deliveryCode: "1234",
    deliveryCodeStatus: "RECEIVED",
  });
});

Deno.test("persistStopProofs grava status POD e delivery_code no sync sem tocar em imagem", async () => {
  const { client, upserts } = fakeSupabase({
    paradas: [{ id: "stop-1", stop_index: 1 }],
    provas: [{ stop_id: "stop-1", pod_status: null }],
  });
  const r = await persistStopProofs(client, "order-1", [
    { address: "coleta" },
    { address: "entrega", POD: { status: "DELIVERED" }, delivery_code: { value: "1234", status: "RECEIVED" } },
  ]);
  assertEquals(r, { ok: true, comprovantes: 1 });
  assertEquals(upserts.length, 1);
  assertEquals(upserts[0].stop_id, "stop-1");
  assertEquals(upserts[0].order_id, "order-1");
  assertEquals(upserts[0].pod_status, "delivered");
  assertEquals(upserts[0].delivery_code, "1234");
  assertEquals(upserts[0].pod_image_url, undefined);
  assertEquals(upserts[0].pod_delivered_at, undefined);
});

Deno.test("sync nunca rebaixa comprovante ja entregue para pendente", () => {
  const patch = montarPatchProva(
    { pod_status: "delivered", pop_status: "picked_up", delivery_code: "1234" },
    { stopIndex: 1, podStatus: "pending", popStatus: "pending", deliveryCode: null, deliveryCodeStatus: null },
  );
  assertEquals(patch, {});
});

Deno.test("persistStopProofs nao grava nada quando o pedido nao tem POD no GET", async () => {
  const { client, upserts } = fakeSupabase({ paradas: [{ id: "stop-1", stop_index: 1 }] });
  const r = await persistStopProofs(client, "order-1", [{ address: "coleta" }, { address: "entrega" }]);
  assertEquals(r, { ok: true, comprovantes: 0 });
  assertEquals(upserts.length, 0);
});

Deno.test("persistStopProofs nao falha se a parada ainda nao existe na base", async () => {
  const { client, upserts } = fakeSupabase({ paradas: [] });
  const r = await persistStopProofs(client, "order-1", [{ POD: { status: "DELIVERED" } }]);
  assertEquals(r, { ok: true, comprovantes: 0 });
  assertEquals(upserts.length, 0);
});
