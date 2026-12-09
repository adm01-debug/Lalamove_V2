import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Etapa 60: a matriz de rotas protegidas vem do inventario gerado a partir de
 * `src/App.tsx` (`scripts/inventario/gerar-rotas.mjs`), nao de uma lista escrita
 * a mao. Quando alguem muda o `requiredRole` de uma rota, o spec de RBAC passa a
 * cobrar a nova regra no proximo push — e `Guardas de perimetro` ja garante que o
 * inventario esta atualizado (`gerar-rotas.mjs --check`).
 *
 * Rotas com parametro (`:id`) ou curinga (`*`) ficam fora: nao ha URL concreta
 * para visitar num teste de redirecionamento.
 */
export type Papel = 'admin' | 'manager' | 'operator' | 'viewer';

export interface RotaProtegida {
  caminho: string;
  papel: Papel;
}

interface Inventario {
  rotas: Array<{ caminho: string; protegida: boolean; papel: string | null }>;
}

const CAMINHO_INVENTARIO = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  'inventario',
  'estado',
  'rotas.json',
);

/** Hierarquia default-deny: admin > manager > operator > viewer. */
export const FORCA_DO_PAPEL: Record<Papel, number> = {
  viewer: 1,
  operator: 2,
  manager: 3,
  admin: 4,
};

export function carregarRotasProtegidas(): RotaProtegida[] {
  const json = JSON.parse(readFileSync(CAMINHO_INVENTARIO, 'utf8')) as Inventario;
  return json.rotas
    .filter(
      (rota) =>
        rota.protegida &&
        rota.papel !== null &&
        !rota.caminho.includes(':') &&
        !rota.caminho.includes('*'),
    )
    .map((rota) => ({ caminho: rota.caminho, papel: rota.papel as Papel }));
}

/** Rotas que exigem papel acima de `papel` — o que ele nunca pode ver. */
export function rotasAcimaDe(papel: Papel, rotas = carregarRotasProtegidas()): RotaProtegida[] {
  return rotas.filter((rota) => FORCA_DO_PAPEL[rota.papel] > FORCA_DO_PAPEL[papel]);
}

/** Rotas que o papel alcanca pela hierarquia. */
export function rotasAcessiveisPor(papel: Papel, rotas = carregarRotasProtegidas()): RotaProtegida[] {
  return rotas.filter((rota) => FORCA_DO_PAPEL[rota.papel] <= FORCA_DO_PAPEL[papel]);
}