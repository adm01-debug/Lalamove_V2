import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const estado = vi.hoisted(() => ({
  invocacoes: [] as string[],
  resposta: { data: { status: 'ok', message: 'ok' }, error: null as unknown },
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    functions: {
      invoke: async (_nome: string, opcoes: { body: { service: string } }) => {
        estado.invocacoes.push(opcoes.body.service);
        return estado.resposta;
      },
    },
  },
}));

import { checkCadastrosExternosAPI, checkLalamoveAPI, checkMapboxAPI, comCacheDeSonda, esquecerSondas } from '@/hooks/healthChecks';

let agora = 1_700_000_000_000;

beforeEach(() => {
  estado.invocacoes = [];
  estado.resposta = { data: { status: 'ok', message: 'ok' }, error: null };
  esquecerSondas();
  agora = 1_700_000_000_000;
  vi.spyOn(Date, 'now').mockImplementation(() => agora);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('FE-093 - sonda de API externa com memoria', () => {
  it('duas rodadas dentro de 5 min gastam uma unica chamada', async () => {
    await comCacheDeSonda('api:lalamove', checkLalamoveAPI);
    agora += 60_000;
    await comCacheDeSonda('api:lalamove', checkLalamoveAPI);
    expect(estado.invocacoes).toEqual(['lalamove']);
  });

  it('passados 5 min a sonda e refeita', async () => {
    await comCacheDeSonda('api:lalamove', checkLalamoveAPI);
    agora += 5 * 60_000 + 1;
    await comCacheDeSonda('api:lalamove', checkLalamoveAPI);
    expect(estado.invocacoes).toEqual(['lalamove', 'lalamove']);
  });

  it('resultado ruim vale so 1 min, para a recuperacao aparecer no ciclo seguinte', async () => {
    estado.resposta = { data: { status: 'down', message: 'fora' }, error: null };
    await comCacheDeSonda('api:teste', checkLalamoveAPI);
    agora += 61_000;
    estado.resposta = { data: { status: 'ok', message: 'voltou' }, error: null };
    const r = await comCacheDeSonda('api:teste', checkLalamoveAPI);
    expect(estado.invocacoes).toEqual(['lalamove', 'lalamove']);
    expect(r.status).toBe('ok');
  });

  it('resultado ruim nao e refeito antes de 1 min', async () => {
    estado.resposta = { data: { status: 'down', message: 'fora' }, error: null };
    await comCacheDeSonda('api:teste', checkLalamoveAPI);
    agora += 30_000;
    await comCacheDeSonda('api:teste', checkLalamoveAPI);
    expect(estado.invocacoes).toEqual(['lalamove']);
  });

  it('cada servico tem sua propria memoria', async () => {
    await comCacheDeSonda('api:lalamove', checkLalamoveAPI);
    await comCacheDeSonda('api:mapbox', checkMapboxAPI);
    expect(estado.invocacoes).toEqual(['lalamove', 'mapbox']);
  });

  it('cadastros externos sondam o espelho do Singu, nao o Bitrix24', async () => {
    const r = await comCacheDeSonda('api:cadastros-externos', checkCadastrosExternosAPI);
    expect(estado.invocacoes).toEqual(['cadastros-externos']);
    expect(r.status).toBe('ok');
  });

  it('esquecerSondas libera a proxima rodada', async () => {
    await comCacheDeSonda('api:lalamove', checkLalamoveAPI);
    esquecerSondas();
    await comCacheDeSonda('api:lalamove', checkLalamoveAPI);
    expect(estado.invocacoes).toEqual(['lalamove', 'lalamove']);
  });

  it('sonda que lanca nao fica guardada', async () => {
    let chamadas = 0;
    const instavel = vi.fn(async () => {
      chamadas += 1;
      if (chamadas === 1) throw new Error('rede');
      return { status: 'ok' as const, lastChecked: new Date().toISOString() };
    });
    await expect(comCacheDeSonda('api:instavel', instavel)).rejects.toThrow('rede');
    const r = await comCacheDeSonda('api:instavel', instavel);
    expect(instavel).toHaveBeenCalledTimes(2);
    expect(r.status).toBe('ok');
  });
});