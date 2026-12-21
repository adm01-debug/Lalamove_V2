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

  it('preserva search e hash do location do react-router (deep-link canonico)', () => {
    expect(resolveRedirectFrom({ from: { pathname: '/orders', search: '?pedido=o-1' } }))
      .toBe('/orders?pedido=o-1');
    expect(resolveRedirectFrom({ from: { pathname: '/live-map', search: '?motorista=d-1', hash: '#foco' } }))
      .toBe('/live-map?motorista=d-1#foco');
    expect(resolveRedirectFrom({ from: { pathname: '/approvals', search: '?item=a-1' } }))
      .toBe('/approvals?item=a-1');
  });

  it('search/hash que nao comecam com ?/# sao ignorados', () => {
    expect(resolveRedirectFrom({ from: { pathname: '/orders', search: 'pedido=1', hash: 'x' } }))
      .toBe('/orders');
  });
});