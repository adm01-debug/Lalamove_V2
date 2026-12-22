#!/usr/bin/env node
/**
 * Item 869: toda pasta em `supabase/functions/` precisa de bloco `[functions.<nome>]`
 * em `supabase/config.toml`.
 *
 * Sem o bloco, o deploy usa o default `verify_jwt = true`. Uma edge de webhook ou
 * cron criada sem bloco e publicada exigindo login falha em producao sem ninguem
 * perceber: o Supabase responde 401 antes do codigo rodar.
 *
 * Item 880 (descomissionamento do Bitrix24): o contrario tambem conta. Depois
 * que uma pasta sai do repositorio, `supabase functions deploy` nao apaga a
 * function publicada — ela fica no ar, acessivel, sem codigo no repositorio que
 * a mantenha. Aqui o bloco `[functions.<nome>]` sem pasta e tratado como
 * orfao: o workflow de deploy o remove de producao e este check impede que o
 * bloco volte sozinho.
 *
 * Uso: node scripts/ci/check-functions-config.mjs
 * Saida: 0 = todas as edges tem bloco e nenhum bloco e orfao, 1 = falta ou sobra.
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';

export const FUNCTIONS_DIR = 'supabase/functions';
export const CONFIG_PATH = 'supabase/config.toml';

/** Pastas que nao viram function publicada. */
const IGNORADAS = new Set(['_shared', '_tests', 'node_modules']);

export function pastasDeFuncao(raiz = FUNCTIONS_DIR) {
  if (!existsSync(raiz)) return [];
  return readdirSync(raiz, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !IGNORADAS.has(d.name) && !d.name.startsWith('.'))
    .map((d) => d.name)
    .sort();
}

export function nomesComBloco(caminhoConfig = CONFIG_PATH) {
  const texto = readFileSync(caminhoConfig, 'utf8');
  const nomes = new Set();
  for (const linha of texto.split('\n')) {
    const m = linha.match(/^\[functions\.([A-Za-z0-9_-]+)\]/u);
    if (m) nomes.add(m[1]);
  }
  return nomes;
}

/** Blocos de config.toml que nao tem mais pasta em `supabase/functions/`. */
export function blocosOrfaos() {
  const pastas = new Set(pastasDeFuncao());
  return [...nomesComBloco()].filter((nome) => !pastas.has(nome)).sort();
}

export function edgesSemBloco() {
  const blocos = nomesComBloco();
  return pastasDeFuncao().filter((nome) => !blocos.has(nome));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const faltando = edgesSemBloco();
  if (faltando.length > 0) {
    console.error(
      `Edges sem bloco [functions.<nome>] em ${CONFIG_PATH} (o deploy usaria verify_jwt = true):\n  ${faltando.join('\n  ')}`,
    );
    process.exit(1);
  }
  const orfaos = blocosOrfaos();
  if (orfaos.length > 0) {
    console.error(
      `Blocos [functions.<nome>] sem pasta em ${FUNCTIONS_DIR} (function orfa em producao):\n  ${orfaos.join('\n  ')}`,
    );
    process.exit(1);
  }
  console.log(
    `OK: ${pastasDeFuncao().length} edges, todas com bloco em ${CONFIG_PATH}; nenhum bloco orfao.`,
  );
}
