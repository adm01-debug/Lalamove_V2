// E212: confere, antes dos testes, se o banco que eles usam e o de producao.
// Imprime so IGUAL ou DIFERENTE; a ref nunca vai para o log.
// Uso: node scripts/ci/confere-banco-de-teste.mjs <e2e|ci> [--url=<url>] [--producao=<ref>]
import { appendFileSync, existsSync, readFileSync } from 'node:fs';

const producao = (process.argv.find((a) => a.startsWith('--producao='))?.slice(11) ?? process.env.SUPABASE_PROJECT_REF ?? '').trim().toLowerCase();
const url = process.argv.find((a) => a.startsWith('--url='))?.slice(6) ?? process.env.VITE_SUPABASE_URL ?? '';
const alvo = process.argv[2] ?? 'teste';

function refDe(u) {
  const m = /^https?:\/\/([a-z0-9]+)\.supabase\.(co|in)\/?$/i.exec(u.trim());
  return m ? m[1].toLowerCase() : '';
}

function sair(mensagem, codigo) {
  console.error(`[E212 ${alvo}] ${mensagem}`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\n**E212 — banco do ${alvo}:** ${mensagem}\n`);
  }
  process.exit(codigo);
}

const refUsada = refDe(url);
if (!producao) sair('IGUAL/DIFERENTE nao conferido: SUPABASE_PROJECT_REF (ref de producao) ausente.', 1);
if (!refUsada) sair('VITE_SUPABASE_URL ausente ou fora do padrao supabase.co — nao da para ler a ref.', 2);
if (refUsada === producao) sair('IGUAL — o banco do teste e o de producao. Job barrado.', 3);

console.log(`[E212 ${alvo}] DIFERENTE — banco do teste nao e o de producao.`);
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\n**E212 — banco do ${alvo}:** DIFERENTE da producao.\n`);
}