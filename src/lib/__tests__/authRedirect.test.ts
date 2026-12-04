import { describe, it, expect } from 'vitest';
import { resolveRedirectFrom } from '@/lib/authRedirect';

describe('authRedirect - volta para a tela pedida depois do login (etapa 286)', () => {
  it('devolve o pathname guardado pelo AppLayout', () => {
    expect(resolveRedirectFrom({ from: { pathname: '/orders/abc' } })).toBe('/orders/abc');
  });

  it('sem estado nenhum, cai no painel', () => {
    expect(resolveRedirectFrom(null)).toBe('/');
    expect(resolveRedirectFrom(undefined)).toBe('/');
    expect(resolveRedirectFrom({})).toBe('/');
    expect(resolveRedirectFrom({ from: null })).toBe('/');
  });

  it('pathname vazio ou que nao comeca com barra nao vira destino', () => {
    expect(resolveRedirectFrom({ from: { pathname: '' } })).toBe('/');
    expect(resolveRedirectFrom({ from: { pathname: 'orders' } })).toBe('/');
    expect(resolveRedirectFrom({ from: { pathname: 'https://evil.example' } })).toBe('/');
  });

  it('nao aceita //host nem /\\host (protocol-relative sai do app)', () => {
    expect(resolveRedirectFrom({ from: { pathname: '//evil.example/x' } })).toBe('/');
    expect(resolveRedirectFrom({ from: { pathname: '/\\evil.example' } })).toBe('/');
  });

  it('query e hash do caminho interno sao preservados', () => {
    expect(resolveRedirectFrom({ from: { pathname: '/alerts?severity=CRITICAL' } }))
      .toBe('/alerts?severity=CRITICAL');
  });
});
