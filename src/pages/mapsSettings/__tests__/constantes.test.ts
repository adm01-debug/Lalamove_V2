import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { FUNCTION_SUPPORT } from '../constantes';

/**
 * A matriz de /settings/maps precisa espelhar `supports` do geo-gateway: célula
 * habilitada para um provedor que responde 501 faz o admin trocar e quebrar a
 * função (MB-063). Lê o código real dos providers em vez de repetir a lista.
 */
function supportsDe(provider: 'mapbox' | 'google'): Set<string> {
  const arquivo = resolve(
    process.cwd(),
    `supabase/functions/geo-gateway/providers/${provider}.ts`,
  );
  const fonte = readFileSync(arquivo, 'utf8');
  const lista = fonte.match(/readonly supports = new Set<[\s\S]*?>\(\[([^\]]*)\]\)/);
  if (!lista) throw new Error(`supports nao encontrado em ${arquivo}`);
  return new Set(
    lista[1]
      .split(',')
      .map((s) => s.trim().replace(/^["']|["']$/g, ''))
      .filter(Boolean),
  );
}

const FUNCOES = Object.keys(FUNCTION_SUPPORT) as Array<keyof typeof FUNCTION_SUPPORT>;

describe('FUNCTION_SUPPORT espelha o geo-gateway', () => {
  it.each(['mapbox', 'google'] as const)('célula habilitada = função em supports (%s)', (provider) => {
    const suportadas = supportsDe(provider);
    const divergentes = FUNCOES.filter((fn) => FUNCTION_SUPPORT[fn][provider] !== suportadas.has(fn));
    expect(divergentes).toEqual([]);
  });

  it('Google não aparece como capaz de encaixe na via nem de tiles', () => {
    expect(FUNCTION_SUPPORT.snap.google).toBe(false);
    expect(FUNCTION_SUPPORT.tiles.google).toBe(false);
  });
});
