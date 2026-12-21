import { describe, expect, it } from 'vitest';
import { rotaAtiva } from '@/routes/route-config';

/**
 * Item 620: um item de menu acende pela mesma regra no teclado, na lateral e na
 * barra inferior. Antes a barra usava `startsWith` e a lateral `matchPath`, e
 * as duas discordavam em telas como /cache-status.
 */
describe('rotaAtiva — regra unica de item de menu ativo', () => {
  it('acende a rota exata e as filhas de URL', () => {
    expect(rotaAtiva('/orders', '/orders')).toBe(true);
    expect(rotaAtiva('/orders', '/orders/123')).toBe(true);
    expect(rotaAtiva('/drivers', '/orders')).toBe(false);
  });

  it('a raiz so acende na raiz', () => {
    expect(rotaAtiva('/', '/')).toBe(true);
    expect(rotaAtiva('/', '/orders')).toBe(false);
  });

  it('nao acende por prefixo de texto (o bug do startsWith)', () => {
    expect(rotaAtiva('/cache', '/cache-status')).toBe(false);
    expect(rotaAtiva('/order', '/orders')).toBe(false);
  });

  it('nao acende o pai declarado — esse recebe o destaque de ancestral (UX-050)', () => {
    expect(rotaAtiva('/alerts', '/alert-configurations')).toBe(false);
  });

  it('atalho de ancora nunca fica ativo', () => {
    expect(rotaAtiva('#more', '#more')).toBe(false);
  });
});
