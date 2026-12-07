import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) return arquivos(caminho);
    return /\.(ts|tsx)$/.test(nome) && !/\.test\.tsx?$/.test(nome) ? [caminho] : [];
  });
}

describe('Etapa 173 - paginas nao acessam o banco direto', () => {
  it('nenhum arquivo em src/pages chama supabase.from ou supabase.rpc', () => {
    const infratores = arquivos('src/pages').filter((caminho) => {
      const src = readFileSync(caminho, 'utf8');
      return /supabase\s*\.\s*(from|rpc)\s*\(/.test(src);
    });
    expect(infratores).toEqual([]);
  });
});
