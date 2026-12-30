// E212: o que a tela ve. Numa previa da Vercel apontando para o banco de producao,
// gravar tem de ser recusado no cliente — e ler tem de continuar funcionando.
import { describe, it, expect, afterEach, vi } from 'vitest';

const REF = 'iecgydonctmabiijadsf';
let contador = 0;

async function carregarCliente(host: string, urlSupabase = `https://${REF}.supabase.co`) {
  vi.resetModules();
  vi.stubEnv('VITE_SUPABASE_REF_PRODUCAO__RAW', REF);
  vi.stubEnv('VITE_SUPABASE_URL', urlSupabase);
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'chave-publica-de-teste');
  Object.defineProperty(window, 'location', {
    value: { hostname: host, origin: `https://${host}` },
    configurable: true,
    writable: true,
  });
  contador += 1;
  return import(/* @vite-ignore */ `@/integrations/supabase/client?cliente=${contador}`);
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('cliente Supabase na previa', () => {
  it('recusa insert, update, upsert, delete e rpc com PREVIA_SO_LEITURA', async () => {
    const { supabase } = await carregarCliente('projeto-a1b2c3-team.vercel.app');
    const tabela = supabase.from('lalamove_orders') as never as Record<string, (v: unknown) => any>;
    for (const metodo of ['insert', 'update', 'upsert', 'delete']) {
      const r = tabela[metodo]({ id: '1' });
      expect(r.error?.code).toBe('PREVIA_SO_LEITURA');
      expect(r.status).toBe(403);
    }
    expect((supabase as any).rpc('qualquer_coisa').error?.code).toBe('PREVIA_SO_LEITURA');
  });

  it('deixa a leitura passar (sem trava, o select nao recebe o erro da previa)', async () => {
    const { supabase } = await carregarCliente('projeto-a1b2c3-team.vercel.app');
    const select = (supabase.from('lalamove_orders') as any).select('*');
    expect(select?.error?.code).not.toBe('PREVIA_SO_LEITURA');
  });

  it('em producao nao existe trava: insert nao e recusado de imediato', async () => {
    const { supabase } = await carregarCliente('lalamoveguardian.vercel.app');
    const r = (supabase.from('lalamove_orders') as any).insert({ id: '1' });
    expect(r?.error?.code).not.toBe('PREVIA_SO_LEITURA');
  });
});

describe('storage na previa', () => {
  it('recusa upload, remove, copy e move no bucket', async () => {
    const { supabase } = await carregarCliente('projeto-a1b2c3-team.vercel.app');
    const bucket = (supabase as any).storage.from('avatares');
    for (const metodo of ['upload', 'remove', 'copy', 'move']) {
      expect(bucket[metodo]('a.png', 'b.png').error?.code).toBe('PREVIA_SO_LEITURA');
    }
  });
});
