import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { analisar, compararComBaseline, contar, main, runRatchet } from "./check-camadas.mjs";

const ARQUIVO = "src/components/orders/Exemplo.tsx";

test("conta import do client por alias, caminho relativo e import dinamico", () => {
  for (const linha of [
    "import { supabase } from '@/integrations/supabase/client';",
    'import {\n  supabase,\n} from "../../integrations/supabase/client";',
    'export { supabase } from "@/integrations/supabase/client.ts";',
    "const { supabase } = await import('@/integrations/supabase/client');",
    "import { createClient } from '@supabase/supabase-js';",
  ]) {
    assert.equal(analisar(ARQUIVO, linha).import, 1, linha);
  }
});

test("nao conta tipo, erro do SDK nem comentario", () => {
  assert.deepEqual(
    analisar(
      ARQUIVO,
      [
        "import type { Database } from '@/integrations/supabase/types';",
        "import type { supabase } from '@/integrations/supabase/client';",
        "import { FunctionsHttpError } from '@supabase/supabase-js';",
        "// import { supabase } from '@/integrations/supabase/client';",
        " * supabase.from('orders')",
      ].join("\n"),
    ),
    { import: 0, from: 0 },
  );
});

test("conta .from() literal, inclusive com quebra de linha e storage", () => {
  const codigo = `
    await supabase
      .from('alerts')
    supabase.from(
      "lalamove_orders"
    );
    supabase.storage.from(\`comprovantes\`);
    Array.from('abc'); Uint8Array.from("x"); Buffer.from('y'); Array.from({ length: 2 });
  `;
  assert.equal(analisar(ARQUIVO, codigo).from, 3);
});

test("baseline: arquivo novo ou contagem maior e regressao; queda e melhoria", () => {
  const { regressoes, melhorias } = compararComBaseline(
    { a: { import: 1, from: 2 }, novo: { import: 1, from: 0 } },
    { a: { import: 1, from: 1 }, saiu: { import: 1, from: 0 } },
  );
  assert.deepEqual(regressoes, [
    { arquivo: "a", tipo: "from", permitido: 1, atual: 2 },
    { arquivo: "novo", tipo: "import", permitido: 0, atual: 1 },
  ]);
  assert.deepEqual(melhorias, [{ arquivo: "saiu", tipo: "import", permitido: 1, atual: 0 }]);
});

test("acesso novo derruba o guard; testes e hooks ficam de fora", (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "camadas-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  t.mock.method(console, "log", () => {});
  t.mock.method(console, "error", () => {});
  const grava = (relativo, conteudo) => {
    mkdirSync(path.dirname(path.join(root, relativo)), { recursive: true });
    writeFileSync(path.join(root, relativo), conteudo);
  };
  const acesso = "import { supabase } from '@/integrations/supabase/client';\nsupabase.from('x');\n";
  const baselinePath = path.join(root, "baseline.json");

  grava("src/components/Antigo.tsx", acesso);
  grava("src/components/__tests__/Antigo.tsx", acesso);
  grava("src/pages/Pagina.test.tsx", acesso);
  grava("src/hooks/useX.ts", acesso);
  runRatchet({ root, baselinePath, updateBaseline: true });
  assert.deepEqual(Object.keys(contar(root)), ["src/components/Antigo.tsx"]);
  assert.equal(runRatchet({ root, baselinePath }), 0);

  grava("src/pages/Nova.tsx", acesso);
  assert.equal(runRatchet({ root, baselinePath }), 1);
});

test("o src real nao passa do baseline", (t) => {
  const erros = [];
  t.mock.method(console, "log", () => {});
  t.mock.method(console, "error", (linha) => erros.push(linha));
  assert.equal(main([]), 0, erros.join("\n"));
});
