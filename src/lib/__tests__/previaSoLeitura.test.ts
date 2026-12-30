import { describe, it, expect, afterEach, vi } from 'vitest';
import { ehPreviaVercel } from '@/lib/previaSoLeitura';
import { isPreviewHost } from '@/lib/previewHosts';

// A constante PREVIA_SO_LEITURA e decidida no import. Cada caso recarrega o modulo
// com a URL do Supabase e o host da janela no lugar — e o que a tela ve.
const REF = 'iecgydonctmabiijadsf';
const URL_PRODUCAO = `https://${REF}.supabase.co`;
const HOST_PREVIA = 'projeto-a1b2c3-team.vercel.app';
let contador = 0;

async function carregarPrevia(host: string, urlSupabase: string, refProducao = REF) {
  vi.resetModules();
  vi.stubEnv('VITE_SUPABASE_REF_PRODUCAO__RAW', refProducao);
  vi.stubEnv('VITE_SUPABASE_URL', urlSupabase);
  Object.defineProperty(window, 'location', {
    value: { hostname: host, origin: `https://${host}` },
    configurable: true,
    writable: true,
  });
  contador += 1;
  return import(/* @vite-ignore */ `@/lib/previaSoLeitura?caso=${contador}`);
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('ehPreviaVercel', () => {
  it('reconhece a previa (hash e escopo no nome)', () => {
    expect(ehPreviaVercel(HOST_PREVIA)).toBe(true);
    expect(ehPreviaVercel('PROJETO-X1Y2Z3-TEAM.VERCEL.APP')).toBe(true);
  });

  it('nao trata o dominio de producao da Vercel nem alias proprio como previa', () => {
    expect(ehPreviaVercel('lalamoveguardian.vercel.app')).toBe(false);
    expect(ehPreviaVercel('app.lalamove.com')).toBe(false);
    expect(ehPreviaVercel('localhost')).toBe(false);
  });
});

describe('trava da previa (E212)', () => {
  it('previa + banco de producao = somente leitura', async () => {
    const m = await carregarPrevia(HOST_PREVIA, URL_PRODUCAO);
    expect(m.PREVIA_SO_LEITURA).toBe(true);
    expect(m.escritaBloqueada()).toBe(true);
    expect(m.avisoPreviaSoLeitura()).toMatch(/somente leitura/i);
  });

  it('producao (dominio sem hash) grava normalmente', async () => {
    const m = await carregarPrevia('lalamoveguardian.vercel.app', URL_PRODUCAO);
    expect(m.PREVIA_SO_LEITURA).toBe(false);
    expect(m.avisoPreviaSoLeitura()).toBeNull();
  });

  it('previa apontando para OUTRO banco nao e bloqueada', async () => {
    const m = await carregarPrevia(HOST_PREVIA, 'https://outroprojetoqualquer.supabase.co');
    expect(m.PREVIA_SO_LEITURA).toBe(false);
  });

  it('build sem o ref de producao nao bloqueia (nao adivinha)', async () => {
    const m = await carregarPrevia(HOST_PREVIA, URL_PRODUCAO, '');
    expect(m.PREVIA_SO_LEITURA).toBe(false);
  });

  it('host de editor (lovable) segue a mesma regra', async () => {
    expect(isPreviewHost('preview--abc.lovable.dev')).toBe(true);
    const m = await carregarPrevia('preview--abc.lovable.dev', URL_PRODUCAO);
    expect(m.PREVIA_SO_LEITURA).toBe(true);
  });
});
