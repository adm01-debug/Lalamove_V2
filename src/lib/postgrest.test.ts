import { describe, it, expect } from 'vitest';
import { escapeIlike, buildOrIlike } from './postgrest';

describe('escape de filtro PostgREST (etapa 183)', () => {
  it('escapa a virgula, que separa condicoes dentro de .or()', () => {
    expect(escapeIlike('Silva, Maria')).toBe('Silva\\, Maria');
  });

  it('escapa parenteses, que abrem grupo de condicoes', () => {
    expect(escapeIlike('a(b)c')).toBe('a\\(b\\)c');
  });

  it('escapa o ponto, que separa coluna.operador.valor', () => {
    expect(escapeIlike('a.b')).toBe('a\\.b');
  });

  it('escapa a barra invertida, que e o proprio caractere de escape', () => {
    expect(escapeIlike('a\\b')).toBe('a\\\\b');
  });

  it('nao mutila o termo: o valor continua reconhecivel na busca', () => {
    expect(escapeIlike('Silva, Maria')).toContain('Silva');
    expect(escapeIlike('Silva, Maria')).toContain('Maria');
  });

  it('monta o .or() com cada campo passado por escape', () => {
    expect(buildOrIlike(['customer_name'], 'a,b')).toBe('customer_name.ilike.%a\\,b%');
    expect(buildOrIlike(['a', 'b'], 'x')).toBe('a.ilike.%x%,b.ilike.%x%');
  });

  it('um termo com estrutura de filtro nao cria condicao extra', () => {
    const filtro = buildOrIlike(['customer_name'], 'x),id.neq.0');
    // Toda virgula do termo precisa estar escapada: so uma virgula separando campos.
    const virgulasSoltas = filtro.split('').filter((c, i) => c === ',' && filtro[i - 1] !== '\\');
    expect(virgulasSoltas).toHaveLength(0);
  });
});
