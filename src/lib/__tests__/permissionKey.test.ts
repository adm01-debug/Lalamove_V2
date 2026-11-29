import { describe, it, expect } from 'vitest';
import { chaveDe, lerChave } from '../permissionKey';

const UUID = '550e8400-e29b-41d4-a716-446655440000';
const chaveAntiga = (role: string, id: string) => role + '-' + id;

describe('chave de permissão pendente', () => {
  it('preserva o UUID inteiro, com todos os hífens', () => {
    expect(lerChave(chaveDe('manager', UUID))).toEqual({ role: 'manager', permissionId: UUID });
  });

  it('separa no primeiro separador, mesmo com permissão que tenha o caractere', () => {
    expect(lerChave(chaveDe('operator', 'a|b'))).toEqual({ role: 'operator', permissionId: 'a|b' });
  });

  it('o separador antigo (hífen) truncava o UUID e gerava insert com UUID inválido', () => {
    const [role, truncado] = chaveAntiga('manager', UUID).split('-');
    expect(role).toBe('manager');
    expect(truncado).toBe('550e8400');
    expect(truncado).not.toBe(UUID);
  });

  it('cobre os quatro papéis sem colisão entre papéis', () => {
    const chaves = (['admin', 'manager', 'operator', 'viewer'] as const).map(r => chaveDe(r, UUID));
    expect(new Set(chaves).size).toBe(4);
    chaves.forEach(c => expect(lerChave(c).permissionId).toBe(UUID));
  });
});