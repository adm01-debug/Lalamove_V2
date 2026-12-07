import { assert, assertFalse } from "jsr:@std/assert@1";

// Etapa 198: o helper cors.ts (etapa 058) já decidia a origem por requisição,
// mas três edges continuavam com a constante fixa da versão antiga —
// lalamove-webhook ecoava só ALLOWED_ORIGINS[0] (o preview da Vercel quebrava
// por CORS) e llm-wh/job-worker liberavam * para qualquer site.
// Este teste trava o estado: as três precisam usar corsFor(req) e nenhuma pode
// voltar a fixar Access-Control-Allow-Origin.
const EDGES = [
  "lalamove-webhook/index.ts",
  "llm-wh/index.ts",
  "job-worker/index.ts",
  // Etapa 058 (2026-12-07): estas três ficaram com o `*` fixo do helper do
  // supabase-js (`lalamove-gateway`, `lalamove-token-refresh`) ou sem nenhum
  // cabeçalho de CORS no preflight (`login-guard`), e o job de integração vivia
  // vermelho na main por isso. Ficam travadas aqui pelo mesmo motivo das três
  // acima.
  "lalamove-gateway/index.ts",
  "lalamove-token-refresh/index.ts",
  "login-guard/index.ts",
];

async function ler(edge: string): Promise<string> {
  return await Deno.readTextFile(new URL(`../${edge}`, import.meta.url));
}

for (const edge of EDGES) {
  Deno.test(
    "cors " + edge + ": usa corsFor(req) do helper compartilhado",
    async () => {
      const src = await ler(edge);
      assert(src.includes("corsFor(req)"), edge + " não chama corsFor(req)");
      assert(
        src.includes('from "../_shared/cors.ts"'),
        edge + " não importa o helper compartilhado",
      );
    },
  );

  Deno.test("cors " + edge + ": nenhuma origem fixa ou curinga", async () => {
    const src = await ler(edge);
    assertFalse(
      /Access-Control-Allow-Origin['\"]?\s*:/.test(src),
      edge + " ainda declara Access-Control-Allow-Origin na mão",
    );
    assertFalse(src.includes("'*'"), edge + " ainda tem curinga");
    assertFalse(
      src.includes("allowedOrigins[0]"),
      edge + " ainda fixa a primeira origem",
    );
    assertFalse(
      src.includes("jobWorkerCorsHeaders"),
      edge + " ainda usa a constante antiga",
    );
    assertFalse(
      /const corsHeaders\s*=/.test(src),
      edge + " ainda define corsHeaders fixo",
    );
  });
}
