// B-042 / etapa 262: nenhuma das duas edges pode devolver detalhe interno ao
// cliente. O lalamove-api repassava o corpo cru quando a Lalamove respondia
// fora do formato {errors:[...]} (pagina de WAF, HTML, texto livre) e o gateway
// devolvia err.message de qualquer excecao nao prevista.
import { assert } from "https://deno.land/std@0.224.0/assert/mod.ts";

const raiz = new URL("../../../", import.meta.url);
const api = await Deno.readTextFile(new URL("supabase/functions/lalamove-api/index.ts", raiz));
const gw = await Deno.readTextFile(new URL("supabase/functions/lalamove-gateway/index.ts", raiz));

Deno.test("lalamove-api: corpo fora do formato documentado vira rotulo por status", () => {
  assert(api.includes("function errorLabelForStatus"), "rotulo publico ausente");
  const i = api.indexOf("const errorJson = JSON.parse(responseText)");
  assert(i > 0);
  const bloco = api.slice(i, i + 1200);
  assert(
    bloco.includes("errorDetail = errorLabelForStatus(response.status)"),
    "fallback ainda devolve o texto cru da Lalamove",
  );
  // os dois caminhos do try/catch precisam passar pelo rotulo
  assert(bloco.split("errorDetail = errorLabelForStatus").length - 1 >= 2, "catch sem rotulo");
});

Deno.test("lalamove-api: formato {errors:[...]} continua produzindo a mensagem util", () => {
  assert(api.includes("e.id}: ${e.message}"), "mapeamento de errors[] removido por engano");
});

Deno.test("lalamove-api: o texto cru continua indo para o log", () => {
  assert(api.includes("Error response body: ${responseText.substring(0, 500)}"), "log do detalhe foi suprimido");
});

Deno.test("gateway: excecao nao prevista nao devolve err.message", () => {
  // o handler tem 4 catch (err): o do handler principal e o ultimo
  const i = gw.lastIndexOf("} catch (err) {");
  assert(i > 0, "catch final do gateway nao encontrado");
  const bloco = gw.slice(i, i + 600);
  assert(bloco.includes("'Erro interno no gateway'"), "mensagem generica ausente");
  assert(bloco.includes("console.error"), "a causa real precisa ir para o log");
  assert(!bloco.includes("error: message"), "err.message ainda vai para o cliente");
  assert(bloco.includes("requestId"), "requestId precisa continuar ligando queixa ao log");
});

Deno.test("gateway: erro do upstream nao repassa o corpo cru", () => {
  assert(!gw.includes("body: parsed"), "corpo cru do upstream ainda volta para o cliente");
});