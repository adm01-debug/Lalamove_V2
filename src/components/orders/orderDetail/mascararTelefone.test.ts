import { describe, expect, it } from 'vitest';
import { mascararTelefone } from './mascararTelefone';

describe('mascararTelefone', () => {
  it('mantém DDI e DDD e esconde o miolo', () => {
    expect(mascararTelefone('+55 41 99888-7777')).toBe('+55 41 *****-7777');
  });

  it('não deixa número curto vazar', () => {
    expect(mascararTelefone('99888')).toBe('*****');
  });

  it('devolve travessão quando não há telefone', () => {
    expect(mascararTelefone(null)).toBe('—');
  });

  it('avisa que o papel nao pode ver, em vez de parecer que nao ha telefone', () => {
    expect(mascararTelefone('***RESTRITO***')).toBe('telefone restrito');
  });
});
