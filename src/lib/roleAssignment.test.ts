import { describe, it, expect } from 'vitest';
import {
  isValidUserId,
  validateUserId,
  shortUserId,
  knownUserIds,
  normalizeUserId,
  revokeSummary,
  isEmail,
  validateUserIdentifier,
} from './roleAssignment';

const ID_A = '8f1b2c3d-4e5f-6a7b-8c9d-0e1f2a3b4c5d';
const ID_B = '11111111-2222-3333-4444-555555555555';

describe('roleAssignment', () => {
  it('aceita UUID canonico e recusa texto livre', () => {
    expect(isValidUserId(ID_A)).toBe(true);
    expect(isValidUserId(` ${ID_A.toUpperCase()} `)).toBe(true);
    expect(isValidUserId('admin')).toBe(false);
    expect(isValidUserId('')).toBe(false);
  });

  it('explica cada motivo de recusa em PT-BR', () => {
    expect(validateUserId('')).toMatch(/Informe/);
    expect(validateUserId('   ')).toMatch(/Informe/);
    expect(validateUserId('joao')).toMatch(/UUID/);
    expect(validateUserId(ID_A, [ID_B])).toMatch(/Nenhum usuario/);
    expect(validateUserId(ID_A, [ID_A])).toBeNull();
    expect(validateUserId(ID_A, [])).toBeNull();
  });

  it('normaliza o que foi colado', () => {
    expect(normalizeUserId(`\n ${ID_A.toUpperCase()} \t`)).toBe(ID_A);
    expect(normalizeUserId(undefined)).toBe('');
  });

  it('encurta o id para exibir, mantendo curto o que ja e curto', () => {
    expect(shortUserId(ID_A)).toBe('8f1b2c3d...');
    expect(shortUserId('abc')).toBe('abc');
    expect(shortUserId(null)).toBe('');
  });

  it('lista os ids conhecidos sem repetir', () => {
    expect(knownUserIds([{ user_id: ID_A }, { user_id: ID_A }, { user_id: null }, {}])).toEqual([ID_A]);
    expect(knownUserIds(undefined)).toEqual([]);
  });

  it('resumo da revogacao diz quem perde o que', () => {
    const texto = revokeSummary(ID_A, 'Administrador');
    expect(texto).toContain('8f1b2c3d...');
    expect(texto).toContain('Administrador');
    expect(texto).toContain('imediatamente');
  });
});

describe('identificador por UUID ou e-mail', () => {
  it('reconhece e-mail e recusa texto que nao e e-mail', () => {
    expect(isEmail('adm01@promobrindes.com.br')).toBe(true);
    expect(isEmail(' adm01@promobrindes.com.br ')).toBe(true);
    expect(isEmail('adm01@promobrindes')).toBe(false);
    expect(isEmail(ID_A)).toBe(false);
    expect(isEmail('')).toBe(false);
  });

  it('aceita e-mail ou UUID e repete o motivo das recusas', () => {
    expect(validateUserIdentifier('adm01@promobrindes.com.br')).toBeNull();
    expect(validateUserIdentifier(ID_A)).toBeNull();
    expect(validateUserIdentifier('')).toMatch(/Informe/);
    expect(validateUserIdentifier('joao')).toMatch(/UUID/);
    expect(validateUserIdentifier(ID_A, [ID_B])).toMatch(/Nenhum usuario/);
  });
});
