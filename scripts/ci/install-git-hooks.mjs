#!/usr/bin/env node
// Item 76 (SC-9): liga os hooks versionados em `.githooks/` ao `git` local.
// Roda no `prepare` do npm install; sem git, fora de um checkout ou no CI, sai sem fazer nada.

import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const silencioso = { stdio: 'ignore' };
const lerConfig = (chave) => {
  try {
    return execFileSync('git', ['config', '--get', chave], { encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
};

try {
  if (process.env.CI === 'true' || process.env.CI === '1') process.exit(0);
  execFileSync('git', ['rev-parse', '--git-dir'], silencioso);
  if (lerConfig('core.hooksPath') !== '.githooks') {
    execFileSync('git', ['config', 'core.hooksPath', '.githooks'], silencioso);
    console.log('Hooks de git ativados: core.hooksPath=.githooks (pre-commit e commit-msg).');
  }
  // Clones no WSL com core.filemode=false deixam os hooks sem bit +x e o git
  // os ignora silenciosamente; reaplicar o modo aqui garante que rodem.
  if (process.platform !== 'win32') {
    const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
    for (const nome of ['pre-commit', 'commit-msg']) {
      const arquivo = path.join(raiz, '.githooks', nome);
      if (existsSync(arquivo)) chmodSync(arquivo, 0o755);
    }
  }
} catch {
  // Sem git ou em clone sem configuracao: instalar os hooks e opcional.
  process.exit(0);
}
