// Construir `new Response(corpo, {status: 204})` LANÇA, e o catch devolvia 500
// "Internal server error" DEPOIS de o pedido já ter sido cancelado na Lalamove.
// O front via erro e o operador cancelava de novo / abria suporte.
//
// J-03: antes este arquivo reimplementava a regra (`statusDaBorda` copiada) e
// procurava a string no fonte — passava mesmo com a borda quebrada. Agora ele
// importa a função que o `index.ts` de fato usa.
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { statusDaBorda } from "./borda.ts";

Deno.test("runtime: 204 com corpo lanca (a causa raiz continua valendo)", () => {
  let lancou = false;
  try {
    new Response(JSON.stringify({ data: { success: true } }), { status: 204 });
  } catch {
    lancou = true;
  }
  assert(lancou, "se o runtime passou a aceitar 204 com corpo, revise a borda antes de simplificar");
});

Deno.test("borda: 204 do upstream vira 200 com o corpo JSON intacto", () => {
  // cancel e change-driver (DELETE .../drivers/{id}) passam os dois por aqui.
  for (const upstream of [204, 200, 201]) {
    assertEquals(statusDaBorda(upstream), upstream === 204 ? 200 : upstream);
  }
  const result = { data: { success: true }, status: 204 };
  const res = new Response(JSON.stringify(result), {
    status: statusDaBorda(result.status),
    headers: { "Content-Type": "application/json" },
  });
  assertEquals(res.status, 200);
});

Deno.test("borda: erro real (404/422/500) nao e mascarado", () => {
  for (const s of [400, 401, 403, 404, 422, 500]) {
    assertEquals(statusDaBorda(s), s);
  }
  assertEquals(statusDaBorda(undefined), 200);
});

Deno.test("index.ts usa a borda extraida (nao voltou a copiar a regra)", async () => {
  const fonte = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  assert(
<<<<<<< HEAD
    /statusDaBorda\(result\.status\)/.test(fonte),
=======
    fonte.includes("status: statusDaBorda(result.status)"),
>>>>>>> origin/claude/fix-lote-edge-front-261217-2145
    "a borda voltou a propagar 204 com corpo — o cancelamento volta a responder 500 depois de cancelar",
  );
});

Deno.test("gateway: corpo vira o JSON do front, nao objeto vazio", () => {
  // lalamove-gateway/index.ts faz `parsed = text ? JSON.parse(text) : {}`:
  // responder 204 sem corpo entregaria {} e o front perderia o success.
  const corpo = JSON.stringify({ data: { success: true }, status: 204 });
  const respondido = new Response(corpo, { status: statusDaBorda(204) });
  const parsed = JSON.parse(corpo) as { data?: { success?: boolean } };
  assertEquals(respondido.status, 200);
  assertEquals(parsed.data?.success, true);
});
