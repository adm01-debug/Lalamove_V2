import { describe, it, expect } from 'vitest';
import { localDayKey, localDayLabel } from '@/lib/localDay';

describe('localDayKey', () => {
  it('agrupa um pedido da noite no dia local, nao no dia UTC', () => {
    // 2026-11-24 01:30 UTC = 2026-11-23 22:30 em Sao Paulo
    expect(localDayKey('2026-11-24T01:30:00.000Z')).toBe('2026-11-23');
  });

  it('mantem o mesmo dia quando o horario UTC e o de Sao Paulo coincidem', () => {
    expect(localDayKey('2026-11-23T15:00:00.000Z')).toBe('2026-11-23');
  });

  it('aceita Date e trata o valor como instante real', () => {
    expect(localDayKey(new Date('2026-11-24T01:30:00.000Z'))).toBe('2026-11-23');
  });

  it('devolve null quando o horario nao existe', () => {
    expect(localDayKey(null)).toBeNull();
    expect(localDayKey(undefined)).toBeNull();
  });
});

describe('localDayLabel', () => {
  it('nao recua um dia ao formatar a chave', () => {
    // new Date('2026-11-22').toLocaleDateString('pt-BR') imprime 21/11
    expect(localDayLabel('2026-11-22')).toBe('22/11');
  });

  it('formata o primeiro dia do mes', () => {
    expect(localDayLabel('2026-01-01')).toBe('01/01');
  });

  it('devolve a entrada quando ela nao e uma data valida', () => {
    expect(localDayLabel('lixo')).toBe('lixo');
  });
});