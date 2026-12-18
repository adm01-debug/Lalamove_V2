import { describe, it, expect } from 'vitest';
import { acharColuna, normalizarCabecalho } from '../csvImportUtil';

describe('csvImportUtil', () => {
  it('normaliza cabecalho sem acento, minusculo e com underscore', () => {
    expect(normalizarCabecalho('  Endereço Completo ')).toBe('endereco_completo');
    expect(normalizarCabecalho('Phone E.164')).toBe('phone_e_164');
  });

  it('acha a coluna pelo nome normalizado, devolvendo o cabecalho original', () => {
    const headers = ['Nome do contato', 'Telefone'];
    expect(acharColuna(headers, ['nome'])).toBe('Nome do contato');
    expect(acharColuna(headers, ['phone', 'telefone'])).toBe('Telefone');
  });

  it('cai para correspondencia parcial quando nao ha nome exato', () => {
    expect(acharColuna(['Celular principal'], ['celular'])).toBe('Celular principal');
  });

  it('devolve null quando nenhum candidato casa', () => {
    expect(acharColuna(['Nome', 'Telefone'], ['ip'])).toBeNull();
  });
});
