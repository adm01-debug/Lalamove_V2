// Etapa 250 (M-126): o termo de busca nao pode quebrar a sintaxe do filtro do PostgREST.
import { describe, it, expect } from 'vitest';
import { sanitizeSearchTerm } from '../useErrorLogs';

// Reproduz o filtro montado em useErrorLogs.ts e verifica que ele nao tem
// nenhum caractere estrutural fora dos separadores esperados.
function filtro(termo: string): string {
  const t = sanitizeSearchTerm(termo);
  return `(error_name.ilike.%${t}%,error_message.ilike.%${t}%)`;
}

describe('etapa 250 — saneamento do termo de busca', () => {
  it('virgula nao cria uma condicao extra', () => {
    const f = filtro('timeout, retry');
    // exatamente uma virgula: a que separa as duas colunas
    expect(f.split(',').length).toBe(2);
    expect(f).not.toContain('timeout,');
  });

  it('parenteses de mensagem de erro nao fecham o grupo', () => {
    const f = filtro('Error (500)');
    // o primeiro ')' precisa ser o que fecha o grupo inteiro, no fim
    expect(f.indexOf(')')).toBe(f.length - 1);
    expect(f).not.toContain('(500)');
  });

  it('mantem termo comum intacto', () => {
    expect(filtro('timeout')).toBe('(error_name.ilike.%timeout%,error_message.ilike.%timeout%)');
  });

  it('aspas e barra invertida saem do filtro', () => {
    const f = filtro('say "hi" \\ ok');
    expect(f).not.toContain('"');
    expect(f).not.toContain('\\');
  });

  it('nao inventa condicao quando o termo e so pontuacao', () => {
    const f = filtro('(),,');
    // sobra curinga neutro (%%), nenhum separador de condicao
    expect(f.split(',').length).toBe(2);
    expect(f).toMatch(/^\(error_name\.ilike\.%+,error_message\.ilike\.%+\)$/);
  });
});
