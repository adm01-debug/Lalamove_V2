import { describe, it, expect } from 'vitest';
import { buildOrIlike, escapeIlike } from '../postgrest';

describe('escapeIlike', () => {
  it('entrega o valor entre aspas, unico jeito de a virgula sobreviver', () => {
    expect(escapeIlike('a,b)c')).toBe('"%a,b)c%"');
    expect(escapeIlike('a.b')).toBe('"%a.b%"');
    expect(escapeIlike('(')).toBe('"%(%"');
    expect(escapeIlike('100%')).toBe('"%100\\\\%%"');
    expect(escapeIlike('a*b')).toBe('"%a*b%"');
  });

  it('escapa a aspa e a barra invertida, que fecham o valor', () => {
    expect(escapeIlike('x\\y')).toBe('"%x\\\\\\\\y%"');
    expect(escapeIlike('a"b')).toBe('"%a\\"b%"');
  });

  it('nao mutila o termo', () => {
    expect(escapeIlike('Silva, Maria')).toBe('"%Silva, Maria%"');
    expect(escapeIlike('Joao Silva')).toBe('"%Joao Silva%"');
  });
});

describe('buildOrIlike', () => {
  it('monta um ilike por campo com o mesmo valor', () => {
    expect(buildOrIlike(['name', 'phone'], 'joao')).toBe('name.ilike."%joao%",phone.ilike."%joao%"');
  });

  it('termo com estrutura de filtro fica dentro do valor', () => {
    expect(buildOrIlike(['name'], 'a,b)c')).toBe('name.ilike."%a,b)c%"');
  });
});