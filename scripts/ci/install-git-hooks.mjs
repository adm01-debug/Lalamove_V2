#!/usr/bin/env node
// Item 76 (SC-9): liga os hooks versionados em `.githooks/` ao `git` local.
// Roda no `prepare` do npm install; sem git, fora de um checkout ou no CI, sai sem fazer nada.

import { execFileSync } from 'node:child_process';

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
  if (lerConfig('core.hooksPath') === '.githooks') process.exit(0);
  execFileSync('git', ['config', 'core.hooksPath', '.githooks'], silencioso);
  console.log('Hooks de git ativados: core.hooksPath=.githooks (pre-commit e commit-msg).');
} catch {
  // Sem git ou em clone sem configuracao: instalar os hooks e opcional.
  process.exit(0);
}
