import { describe, expect, it } from 'vitest';
import { exigirLinhasGravadas, mensagemDeErroGravacao, SemPermissaoError } from './writeGuard';

describe('exigirLinhasGravadas', () => {
  it('passa quando a mutacao devolveu ao menos uma linha', () => {
    expect(() => exigirLinhasGravadas([{ id: 'x' }], 'bloquear este motorista')).not.toThrow();
  });

  it('lanca SemPermissaoError quando a RLS negou (0 linhas)', () => {
    expect(() => exigirLinhasGravadas([], 'excluir este incidente')).toThrow(SemPermissaoError);
  });

  it('trata data nulo como negacao, nao como sucesso', () => {
    expect(() => exigirLinhasGravadas(null, 'aprovar este motorista')).toThrow(SemPermissaoError);
  });

  it('a mensagem diz o que nao foi permitido e que nada foi gravado', () => {
    try {
      exigirLinhasGravadas([], 'bloquear este motorista');
      throw new Error('deveria ter lancado');
    } catch (error) {
      expect((error as Error).message).toBe(
        'Sua conta nao tem permissao para bloquear este motorista. Nada foi gravado.',
      );
    }
  });
});

describe('mensagemDeErroGravacao', () => {
  it('usa a mensagem do guard quando a causa e permissao', () => {
    const erro = new SemPermissaoError('excluir esta regra de risco');
    expect(mensagemDeErroGravacao(erro, 'Falha ao excluir regra.')).toBe(erro.message);
  });

  it('mantem o texto padrao nas outras falhas', () => {
    expect(mensagemDeErroGravacao(new Error('boom'), 'Falha ao excluir regra.')).toBe(
      'Falha ao excluir regra.',
    );
  });
});