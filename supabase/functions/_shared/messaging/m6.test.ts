import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { shouldSendNextStop } from "./auto-notices.ts";
/**
 * Etapa 106: prova de ponta a ponta da decisao do webhook, sem HTTP. O
 * `lalamove_stops` de mentira aceita `update` por `(order_id, stop_index)` e
 * responde as duas contagens que `shouldSendNextStop` pergunta; a cada parada
 * concluida rodamos exatamente a guarda que `efeitoPickedUp` roda.
 */
function multiStopOrder(total: number) {
  const rows = Array.from({ length: total }, (_, i) => ({ stop_index: i, completed_at: null as string | null }));
  const client = {
    from: () => ({
      select: () => {
        let open = false;
        const builder = {
          eq: () => builder,
          is: () => {
            open = true;
            return builder;
          },
          then: (resolve: (v: unknown) => void) =>
            resolve({ count: open ? rows.filter((r) => r.completed_at === null).length : rows.length }),
        };
        return builder;
      },
      update: (patch: { completed_at: string | null }) => {
        const builder = {
          eq: (column: string, value: unknown) => {
            if (column === "stop_index") {
              const row = rows.find((r) => r.stop_index === value);
              if (row) row.completed_at = patch.completed_at;
            }
            return builder;
          },
          then: (resolve: (v: unknown) => void) => resolve({ error: null }),
        };
        return builder;
      },
    }),
  };
  return { rows, client };
}

/** Roda `efeitoPickedUp` na parada `index` e devolve o `seq` do aviso, se saiu. */
async function concluirParada(
  order: ReturnType<typeof multiStopOrder>,
  index: number,
): Promise<number | null> {
  await order.client.from()
    .update({ completed_at: new Date().toISOString() })
    .eq("order_id", "ordem-1")
    .eq("stop_index", index);
  const deveAvisar = await shouldSendNextStop(order.client as never, "ordem-1");
  return deveAvisar ? index + 1 : null;
}

Deno.test("M6: pedido de 3 paradas gera exatamente 2 avisos, um por parada concluida", async () => {
  const order = multiStopOrder(3);
  const avisos: number[] = [];
  for (let i = 0; i < order.rows.length; i++) {
    const seq = await concluirParada(order, i);
    if (seq !== null) avisos.push(seq);
  }
  // Parada 1 e 2 avisam a proxima; a ultima nao tem proxima.
  assertEquals(avisos, [1, 2]);
  // `seq` diferente evita o ledger tratar o segundo aviso como repeticao do primeiro.
  assertEquals(new Set(avisos).size, avisos.length);
});

Deno.test("M6: pedido de 2 paradas nao gera aviso de proxima parada", async () => {
  const order = multiStopOrder(2);
  const avisos: number[] = [];
  for (let i = 0; i < order.rows.length; i++) {
    const seq = await concluirParada(order, i);
    if (seq !== null) avisos.push(seq);
  }
  // Coleta + entrega e o fluxo normal: o M5 ja contou o que vem depois.
  assertEquals(avisos, []);
});

Deno.test("M6: parada ja concluida antes nao conta como proxima", async () => {
  const order = multiStopOrder(3);
  order.rows[0].completed_at = new Date().toISOString();
  // Coleta concluida por outro caminho: o aviso ainda sai (sobram 2 abertas)...
  assertEquals(await concluirParada(order, 1), 2);
  // ...e na ultima parada nao sai mais nada.
  assertEquals(await concluirParada(order, 2), null);
});