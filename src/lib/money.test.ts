import { describe, expect, it } from 'vitest';
import { cents, dominantCurrency, maskBRLInput, parseBRLInput, sumCents } from './money';

describe('sumCents', () => {
  it('soma valores sem perder centavo', () => {
    // 0.1 + 0.2 em ponto flutuante da 0.30000000000000004.
    expect(sumCents([0.1, 0.2])).toBe(0.3);
  });

  it('acumula 1000 parcelas de 0,01 exatamente em 10,00', () => {
    const valores = Array.from({ length: 1000 }, () => 0.01);
    expect(sumCents(valores)).toBe(10);
  });

  it('ignora nulos e negativos ja tratados pelo chamador', () => {
    expect(sumCents([1.5, null, undefined, 2.25])).toBe(3.75);
  });

  it('cents converte com arredondamento bancario do valor exato em centavos', () => {
    expect(cents(19.999)).toBe(2000);
    expect(cents(0)).toBe(0);
  });
});

describe('dominantCurrency', () => {
  it('devolve a moeda do maior valor, nao a do primeiro pedido', () => {
    expect(dominantCurrency([{ currency: 'USD', cost: 10 }, { currency: 'BRL', cost: 1000 }]))
      .toBe('BRL');
  });

  it('ignora custo nulo ao escolher', () => {
    expect(dominantCurrency([{ currency: 'USD', cost: null }, { currency: 'BRL', cost: 5 }]))
      .toBe('BRL');
  });

  it('cai no padrao quando nao ha custo com moeda', () => {
    expect(dominantCurrency([])).toBe('BRL');
    expect(dominantCurrency([{ currency: null, cost: 10 }])).toBe('BRL');
  });
});

describe('maskBRLInput', () => {
  it('digitar da esquerda forma o valor em centavos', () => {
    expect(maskBRLInput('5')).toBe('R$ 0,05');
    expect(maskBRLInput('500')).toBe('R$ 5,00');
    expect(maskBRLInput('12,50')).toBe('R$ 12,50');
    expect(maskBRLInput('R$ 1.234,56')).toBe('R$ 1.234,56');
  });

  it('descarta letra e simbolo em vez de entregar campo invalido', () => {
    expect(maskBRLInput('abc')).toBe('');
    expect(maskBRLInput('R$ 5,0a0')).toBe('R$ 5,00');
  });

  it('corta em 9 digitos: o teto de 500 do bonus nunca estoura o campo', () => {
    expect(maskBRLInput('12345678901')).toBe('R$ 1.234.567,89');
  });

  it('parseBRLInput devolve numero puro para o backend', () => {
    expect(parseBRLInput('R$ 12,50')).toBe('12.50');
    expect(parseBRLInput('R$ 1.234,56')).toBe('1234.56');
    expect(parseBRLInput('')).toBe('');
  });
});
