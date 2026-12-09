import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Papéis da suíte E2E autenticada (etapas 60 e 185).
 *
 * Cada papel tem credencial própria em variável de ambiente, nunca conta real:
 * `E2E_<PAPEL>_EMAIL` + `E2E_<PAPEL>_PASSWORD`. O `global-setup` troca essas
 * credenciais por uma sessão do Supabase e grava `e2e/.auth/<papel>.json` no
 * formato `storageState` do Playwright. Sem as variáveis, o arquivo não existe
 * e o spec que precisa daquele papel se declara pulado com motivo explícito.
 */
export type PapelE2E = 'admin' | 'manager' | 'operator' | 'viewer' | 'mfa';

export const PAPEIS_E2E: readonly PapelE2E[] = ['admin', 'manager', 'operator', 'viewer', 'mfa'] as const;

/** Caminho do `storageState` gerado para o papel. */
export function estadoDe(papel: PapelE2E): string {
  return resolve(dirname(fileURLToPath(import.meta.url)), '..', '.auth', `${papel}.json`);
}

/**
 * `storageState` do papel, ou `undefined` quando ainda não foi gerado.
 * `test.use({ storageState: estadoDe('admin') })` aceita `undefined` (= sem sessão).
 */
export function estadoSeExistir(papel: PapelE2E): string | undefined {
  const caminho = estadoDe(papel);
  return existsSync(caminho) ? caminho : undefined;
}

/** Credenciais do papel vindas do ambiente (CI: secrets; local: `.env`). */
export function credencialDoPapel(papel: PapelE2E): { email: string; senha: string } | null {
  const email = process.env[`E2E_${papel.toUpperCase()}_EMAIL`];
  const senha = process.env[`E2E_${papel.toUpperCase()}_PASSWORD`];
  if (!email || !senha) return null;
  return { email, senha };
}
