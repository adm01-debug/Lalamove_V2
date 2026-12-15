import { assert, assertEquals } from "jsr:@std/assert@1";

/**
 * QA-128 (M-049) â€” prova de nÃ£o-regressÃ£o do POD.
 *
 * O defeito original: um segundo POD_STATUS_CHANGED da MESMA parada, sem imagem,
 * zerava `pod_image_url` e `pod_delivered_at` do evento anterior. A entrega
 * perdia o comprovante e voltava a disparar o alerta de POD faltante.
 *
 * O comportamento vive inline em `index.ts` (arquivo tocado por outras PRs
 * abertas), entÃ£o o teste verifica o FONTE, como jÃ¡ Ã© feito em
 * `simulate-driver-movement/gate-simulacao.test.ts`. Quando o webhook for
 * extraÃ­do para um mÃ³dulo puro, este arquivo passa a chamar a funÃ§Ã£o.
 */
const raiz = new URL("../../../", import.meta.url);
const fonte = await Deno.readTextFile(
  new URL("supabase/functions/lalamove-webhook/index.ts", raiz),
);

Deno.test("QA-128: evento sem imagem/deliveredAt nao apaga o comprovante da parada", () => {
  // UPDATE de lalamove_stops: os campos so entram no patch se vieram no evento.
  assert(
    fonte.includes("if (imageUrl) updates.pod_image_url = imageUrl;"),
    "o UPDATE de lalamove_stops voltou a gravar pod_image_url sem condicionar ao evento",
  );
  assert(
    fonte.includes("if (deliveredIso) updates.pod_delivered_at = deliveredIso;"),
    "o UPDATE de lalamove_stops voltou a gravar pod_delivered_at sem condicionar ao evento",
  );
  assert(
    !/pod_image_url:\s*imageUrl\s*,/.test(fonte),
    "o patch voltou a gravar pod_image_url cru (sem `if (imageUrl)`)",
  );
});

Deno.test("QA-128: upsert de lalamove_stop_proofs preserva a prova anterior quando o campo falta", () => {
  // upsert por stop_id sobrescreve a linha inteira: campo ausente nao pode virar null.
  assert(
    fonte.includes("pod_image_url: imageUrl ?? proofAtual?.pod_image_url ?? null,"),
    "o upsert voltou a mandar pod_image_url cru para lalamove_stop_proofs",
  );
  assert(
    fonte.includes("pod_delivered_at: deliveredIso ?? proofAtual?.pod_delivered_at ?? null,"),
    "o upsert voltou a mandar pod_delivered_at cru para lalamove_stop_proofs",
  );
  // A leitura da prova atual e o que sustenta os `??` acima.
  assert(
    fonte.includes("proofAtual?.pod_image_url") &&
      fonte.includes("const { data: currentProof }"),
    "a leitura da prova atual (que sustenta o `??` acima) sumiu do upsert",
  );
});

Deno.test("QA-128: o patch carrega o status normalizado do evento", () => {
  assertEquals(
    fonte.includes("const updates: Record<string, unknown> = { pod_status: normalizedPod };"),
    true,
  );
});