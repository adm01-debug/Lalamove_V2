import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { qk } from '@/lib/queryKeys';

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) return arquivos(caminho);
    return /\.(ts|tsx)$/.test(nome) && !/\.test\.tsx?$/.test(nome) ? [caminho] : [];
  });
}

describe('Etapa 174 - chaves de query centralizadas', () => {
  it('nenhuma chave de primeiro nivel e escrita como literal', () => {
    const infratores = arquivos('src')
      .filter((caminho) => caminho !== join('src', 'lib', 'queryKeys.ts'))
      .filter((caminho) => /queryKey: \['[^']+'\]/.test(readFileSync(caminho, 'utf8')));
    expect(infratores).toEqual([]);
  });

  it('a factory devolve o mesmo array que o literal antigo devolvia', () => {
    // Se a factory mudar o nome, a invalidacao deixa de casar com a chave da
    // query e a tela para de atualizar sozinha.
    expect(qk.drivers.all()).toEqual(['drivers']);
    expect(qk.activeAlerts.all()).toEqual(['active-alerts']);
    expect(qk.dashboardStats.all()).toEqual(['dashboard-stats']);
    expect(qk.ipWhitelist.all()).toEqual(['ip-whitelist']);
    expect(qk.pendingApprovals.all()).toEqual(['pending-approvals']);
  });

  it('cada chave e unica (duas entradas com o mesmo valor invalidariam a tela errada)', () => {
    const valores: string[] = [];
    for (const entrada of Object.values(qk)) {
      if ('all' in entrada && typeof entrada.all === 'function') {
        valores.push((entrada.all() as readonly string[]).join('/'));
      }
    }
    expect(new Set(valores).size).toBe(valores.length);
  });
});
