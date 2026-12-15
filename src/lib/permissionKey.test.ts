import { describe, expect, it } from 'vitest';
import { parsePermissionKey, permissionKey } from '@/lib/permissionKey';

const UUID = '550e8400-e29b-41d4-a716-446655440000';

describe('permissionKey / parsePermissionKey (A-041)', () => {
  it('ida e volta preserva o UUID inteiro', () => {
    const parsed = parsePermissionKey(permissionKey('manager', UUID));
    expect(parsed).toEqual({ role: 'manager', permissionId: UUID });
  });

  it('UUID nao e truncado no primeiro hifen (o bug)', () => {
    // 'manager-550e8400-e29b-...'.split('-') dava permissionId='550e8400'
    const naive = `manager-${UUID}`.split('-')[1];
    expect(naive).toBe('550e8400');

    const parsed = parsePermissionKey(permissionKey('manager', UUID));
    expect(parsed?.permissionId).toBe(UUID);
    expect(parsed?.permissionId).toHaveLength(36);
    expect(parsed?.permissionId.split('-')).toHaveLength(5);
  });

  it('separa papel e permissao corretamente para todos os papeis', () => {
    for (const role of ['admin', 'manager', 'operator', 'viewer'] as const) {
      expect(parsePermissionKey(permissionKey(role, UUID))).toEqual({ role, permissionId: UUID });
    }
  });

  it('chave de papeis diferentes nao colide', () => {
    expect(permissionKey('manager', UUID)).not.toBe(permissionKey('viewer', UUID));
  });

  it('o separador nao pode aparecer no UUID (senao o parse trunca)', () => {
    const key = permissionKey('manager', UUID);
    // era '-': split('-')[1] devolvia '550e8400' e o insert ia com id invalido
    expect(key.split('-')[1]).not.toBe(UUID);
    expect(key.startsWith('manager-')).toBe(false);
    expect(parsePermissionKey(key)?.permissionId).toBe(UUID);
  });

  it('rejeita chave malformada em vez de gravar com papel errado', () => {
    expect(parsePermissionKey('semseparador')).toBeNull();
    expect(parsePermissionKey('|550e8400')).toBeNull();
    expect(parsePermissionKey('manager|')).toBeNull();
  });
});
