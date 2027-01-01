import { describe, it, expect } from 'vitest';
import { escapeIlike, buildOrIlike } from './postgrest';

describe('escape de filtro PostgREST (etapa 183 / QA-247)', () => {
  it('entrega o valor entre aspas, que e o unico jeito de a virgula sobreviver', () => {
    expect(escapeIlike('Silva, Maria')).toBe('"%Silva, Maria%"');
  });

  it('escapa a aspa e a barra invertida, que fecham o valor', () => {
    expect(escapeIlike('a"b')).toBe('"%a\\"b%"');
    expect(escapeIlike('a\\b')).toBe('"%a\\\\\\\\b%"');
  });

  it('nao mutila o termo: o valor continua reconhecivel na busca', () => {
    expect(escapeIlike('Silva, Maria')).toContain('Silva');
    expect(escapeIlike('Silva, Maria')).toContain('Maria');
  });

  it('monta o .or() com cada campo usando o mesmo valor', () => {
    expect(buildOrIlike(['customer_name'], 'a,b')).toBe('customer_name.ilike."%a,b%"');
    expect(buildOrIlike(['a', 'b'], 'x')).toBe('a.ilike."%x%",b.ilike."%x%"');
  });

  it('um termo com estrutura de filtro nao cria condicao extra', () => {
    // a virgula e o parentese ficam dentro do valor, nao viram novo filtro
    expect(buildOrIlike(['customer_name'], 'x),id.neq.0')).toBe(
      'customer_name.ilike."%x),id.neq.0%"',
    );
  });
});