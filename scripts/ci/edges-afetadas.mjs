#!/usr/bin/env node
/**
 * Quais edge functions um intervalo de commits muda de verdade.
 *
 * Usado pelo deploy-edges.yml para saber o que conferir depois de publicar e o que
 * republicar do SHA anterior se a conferencia falhar. Olhar so a pasta alterada nao
 * basta: mudanca em `_shared/`, em arquivo que uma edge importa da pasta de outra
 * (ex.: lalamove-api importa lalamove-webhook/notificationQueue.ts) ou no bloco
 * `[functions.<nome>]` do config.toml tambem muda o que vai para o ar.
 *
 * Uso: node scripts/ci/edges-afetadas.mjs <sha-base> [--todas]
 * --todas (dispatch manual): devolve todas, mesmo que o diff nao toque nenhuma.
 * Saida (stdout): nomes separados por espaco. Exit 1 se o diff nao puder ser lido.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { posix } from 'node:path';
import { CONFIG_PATH, FUNCTIONS_DIR, pastasDeFuncao } from './check-functions-config.mjs';

// `from './x'`, `import './x'` e `import('./x')`. Especificador sem `./` e remoto.
const IMPORT_RELATIVO = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])(\.{1,2}\/[^'"\n]+)\1/g;
const TESTE = /(\.test\.tsx?|\/__tests__\/.*|\/__fixtures__\/.*)$/;

export function importsRelativos(codigo) {
  return [...codigo.matchAll(IMPORT_RELATIVO)].map((m) => m[2]);
}

/**
 * Arquivos locais que entram no bundle a partir de `entrada`. Import que aponta para
 * arquivo inexistente continua na lista: e assim que um arquivo apagado aparece.
 */
export function grafoDe(entrada, ler) {
  const vistos = new Set([entrada]);
  const fila = [entrada];
  while (fila.length > 0) {
    const atual = fila.pop();
    const codigo = ler(atual);
    if (codigo === null) continue;
    for (const alvo of importsRelativos(codigo)) {
      const caminho = posix.join(posix.dirname(atual), alvo);
      if (!vistos.has(caminho)) {
        vistos.add(caminho);
        fila.push(caminho);
      }
    }
  }
  return vistos;
}

/** `nome -> linhas uteis` de cada bloco `[functions.<nome>]`. */
export function blocosDeConfig(texto) {
  const blocos = new Map();
  let nome = null;
  for (const bruta of texto.split('\n')) {
    const linha = bruta.trim();
    if (!linha || linha.startsWith('#')) continue;
    if (linha.startsWith('[')) {
      nome = /^\[functions\.([A-Za-z0-9_-]+)[\].]/.exec(linha)?.[1] ?? null;
      if (nome) blocos.set(nome, `${blocos.get(nome) ?? ''}${linha}\n`);
      continue;
    }
    if (nome) blocos.set(nome, `${blocos.get(nome)}${linha}\n`);
  }
  return blocos;
}

export function edgesAfetadas({ alterados, funcoes, ler, configAntes = '', configDepois = '', todas = false }) {
  // Dispatch manual ou reimplantacao sem mudanca: confere tudo.
  if (todas || alterados.length === 0) return [...funcoes];

  const mudou = new Set(alterados);
  // Arquivo solto na raiz de functions/ (deno.json, import_map.json) vale para todas.
  if (alterados.some((a) => posix.dirname(a) === FUNCTIONS_DIR && !a.endsWith('.md'))) {
    return [...funcoes];
  }

  const antes = blocosDeConfig(configAntes);
  const depois = blocosDeConfig(configDepois);

  return funcoes.filter((nome) => {
    const pasta = `${FUNCTIONS_DIR}/${nome}/`;
    if (antes.get(nome) !== depois.get(nome)) return true;
    if (alterados.some((a) => a.startsWith(pasta) && !TESTE.test(a))) return true;
    return [...grafoDe(`${pasta}index.ts`, ler)].some((a) => mudou.has(a));
  });
}

function lerDoDisco(caminho) {
  return existsSync(caminho) && statSync(caminho).isFile() ? readFileSync(caminho, 'utf8') : null;
}

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [base, opcao] = process.argv.slice(2);
  if (!base) {
    console.error('uso: node scripts/ci/edges-afetadas.mjs <sha-base> [--todas]');
    process.exit(1);
  }
  // --no-renames: o caminho antigo de um arquivo movido tambem precisa aparecer.
  const alterados = git(['diff', '--name-only', '--no-renames', base, 'HEAD'])
    .split('\n')
    .filter(Boolean);
  const afetadas = edgesAfetadas({
    alterados,
    funcoes: pastasDeFuncao(),
    ler: lerDoDisco,
    configAntes: git(['show', `${base}:${CONFIG_PATH}`]),
    configDepois: readFileSync(CONFIG_PATH, 'utf8'),
    todas: opcao === '--todas',
  });
  console.error(`${alterados.length} arquivo(s) desde ${base}; ${afetadas.length} edge(s) afetada(s)`);
  console.log(afetadas.join(' '));
}
