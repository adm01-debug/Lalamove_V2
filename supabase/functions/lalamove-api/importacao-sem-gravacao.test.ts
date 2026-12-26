// Importacao cujo upsert falha nao pode voltar como sucesso: a tela anunciava
// "importada" e o job `lalamove_sync`/`pod_fetch` encerrava sem nova tentativa.
// O `index.ts` sobe o servidor ao ser importado, entao a prova e sobre o fonte.
import { assert, assertMatch } from "https://deno.land/std@0.224.0/assert/mod.ts";

const fonte = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

function bloco(de: string, ate: string): string {
  const inicio = fonte.indexOf(de);
  assert(inicio > -1, `${de} sumiu de lalamove-api/index.ts`);
  return fonte.slice(inicio, fonte.indexOf(ate, inicio));
}

Deno.test("fetch-order responde erro quando o pedido nao foi gravado", () => {
  assertMatch(bloco("case 'fetch-order':", "case 'fetch-orders-bulk':"), /if \(!saved\) return erro\(req, [^;]*, 500\);/);
});

Deno.test("fetch-orders-bulk conta como falha o pedido que nao foi gravado", () => {
  assertMatch(bloco("case 'fetch-orders-bulk':", "case 'edit-order':"), /success: false, error: 'gravação local falhou'/);
});

Deno.test("priority-fee e change-driver aceitos sem gravacao avisam a tela e o painel", () => {
  for (
    const trecho of [
      bloco("case 'priority-fee':", "case 'get-driver':"),
      bloco("case 'change-driver':", "break;\n      }"),
    ]
  ) {
    assertMatch(trecho, /db_sync: false \};\s+try \{\s+await gravarAlertaComDespacho\([^)]*type: 'INTEGRATION_FAILURE'/);
  }
});
