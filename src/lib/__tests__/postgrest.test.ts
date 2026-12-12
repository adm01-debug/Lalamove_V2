import { describe, it, expect } from 'vitest';
import { buildOrIlike, escapeIlike } from '../postgrest';

describe('escapeIlike', () => {
  it('nao deixa virgula, parentese ou ponto quebrarem o filtro', () => {
    expect(escapeIlike('a,b)c')).toBe('a\\,b\\)c');
    expect(escapeIlike('a.b')).toBe('a\\.b');
    expect(escapeIlike('(')).toBe('\\(');
  });

  it('neutraliza os curingas do ilike para o termo casar literalmente', () => {
    expect(escapeIlike('100%')).toBe('100\\%');
    expect(escapeIlike('a_b')).toBe('a\\_b');
  });

  it('escapa a propria contrabarra antes de tudo', () => {
    expect(escapeIlike('x\\y')).toBe('x\\\\y');
  });

  it('e o mesmo escape da busca de pedidos (sem duas regras divergentes)', () => {
    expect(escapeIlike('a*b')).toBe('a\\*b');
  });

  it('preserva o texto digitado: nome com virgula continua buscavel', () => {
    expect(escapeIlike('Silva, Maria')).toBe('Silva\\, Maria');
    expect(escapeIlike('João Silva')).toBe('João Silva');
  });
});

describe('buildOrIlike', () => {
  it('monta o ou entre colunas com o termo ja escapado', () => {
    expect(buildOrIlike(['name', 'phone'], 'joao')).toBe('name.ilike.%joao%,phone.ilike.%joao%');
  });

  it('termo com virgula nao vira um filtro extra', () => {
    expect(buildOrIlike(['name'], 'a,b)c')).toBe('name.ilike.%a\\,b\\)c%');
  });
});