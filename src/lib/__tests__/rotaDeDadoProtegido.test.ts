import { describe, expect, it } from 'vitest';
import { rotaDeDadoProtegido } from '@/lib/rotaDeDadoProtegido';

describe('rotaDeDadoProtegido', () => {
  it('abre aviso nas telas que leem telefone ou cadastros externos', () => {
    expect(rotaDeDadoProtegido('/external-data')).toBe(true);
    expect(rotaDeDadoProtegido('/orders/123')).toBe(true);
    expect(rotaDeDadoProtegido('/live-map')).toBe(true);
    expect(rotaDeDadoProtegido('/drivers')).toBe(true);
  });

  it('nao abre aviso em tela sem dado protegido', () => {
    expect(rotaDeDadoProtegido('/')).toBe(false);
    expect(rotaDeDadoProtegido('/dashboard')).toBe(false);
    expect(rotaDeDadoProtegido('/ordersx')).toBe(false);
  });
});
