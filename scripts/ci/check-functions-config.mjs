#!/usr/bin/env node
/**
 * Item 869: toda pasta em `supabase/functions/` precisa de bloco `[functions.<nome>]`
 * em `supabase/config.toml`.
 *
 * Sem o bloco, o deploy usa o default `verify_jwt = true`. Uma edge de webhook ou
 * cron criada sem bloco e publicada exigindo login falha em producao sem ninguem
 * perceber: o Supabase responde 401 antes do codigo rodar.
 *
 * Uso: node scripts/ci/check-functions-config.mjs
 * Saida: 0 = todas as edges tem bloco, 1 = falta.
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
  console.log(`OK: ${pastasDeFuncao().length} edges, todas com bloco em ${CONFIG_PATH}.`);
}
