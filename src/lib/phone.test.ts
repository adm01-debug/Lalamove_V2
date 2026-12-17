import { describe, it, expect } from 'vitest';
import { validateBrazilianPhone, maskBrazilianPhone, isValidPhoneKind } from '@/lib/phone';

describe('validateBrazilianPhone — casos válidos', () => {
  const validSamples: string[] = [];
  // Gera centenas de números celulares válidos variando DDD (11–99) e sufixo.
  for (let ddd = 11; ddd <= 99; ddd++) {
    for (const suffix of ['87654321', '00000001', '99999999', '12345678']) {
      validSamples.push(`${ddd}9${suffix}`);
    }
  }

  it.each(validSamples)('aceita %s (nacional cru)', (n) => {
    const r = validateBrazilianPhone(n);
    expect(r.valid).toBe(true);
    if (r.valid) {
      expect(r.e164).toBe(`+55${n}`);
      expect(r.national).toBe(n);
      expect(r.country).toBe('BR');
    }
  });

  it.each(validSamples.slice(0, 40))('aceita %s com prefixo +55', (n) => {
    const r = validateBrazilianPhone(`+55${n}`);
    expect(r.valid).toBe(true);
  });

  it.each(validSamples.slice(0, 40))('aceita %s formatado com máscara', (n) => {
    const masked = `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
    const r = validateBrazilianPhone(masked);
    expect(r.valid).toBe(true);
  });

  it('aceita 55 sem + como código do país', () => {
    expect(validateBrazilianPhone('5511987654321').valid).toBe(true);
  });
});

describe('validateBrazilianPhone — rejeições', () => {
  const cases: Array<[string, string, string]> = [
    ['string vazia', '', 'obrigatório'],
    ['espaços apenas', '   ', 'obrigatório'],
    ['apenas letras', 'abcdef', 'inválido'],
    // Item 553: fixo valido passou a ser aceito (ver bloco próprio abaixo);
    // aqui fica so o fixo com primeiro digito fora da faixa 2-5.
    ['fixo com dígito de celular', '1192234567', 'fixo'],
    ['DDD 10', '1098765432', '9 dígitos'],
    ['DDD 09', '0987654321', '9 dígitos'],
    // 10 dígitos comecando em 8 nao e fixo nem celular.
    ['sem nono dígito', '1187654321', 'fixo'],
    ['muitos dígitos', '11987654321000', '9 dígitos'],
    ['nono dígito 8', '11887654321', 'nono dígito'],
    ['nono dígito 0', '11087654321', 'nono dígito'],
    ['apenas 9s', '999999999999', '9 dígitos'],
    ['fixo começando em 9', '1198765432', 'fixo'],
    ['DDD 100', '1009876543', '9 dígitos'],
  ];
  it.each(cases)('rejeita %s (%s)', (_desc, input) => {
    const r = validateBrazilianPhone(input);
    expect(r.valid).toBe(false);
    if (!r.valid) {
      expect(r.e164).toBeNull();
      expect(r.error.length).toBeGreaterThan(0);
    }
  });

  // Todos os DDDs fora da faixa 11–99 devem falhar.
  const invalidDDDs = Array.from({ length: 11 }, (_, i) => i); // 0..10
  it.each(invalidDDDs)('rejeita DDD inválido %s', (ddd) => {
    const n = `${String(ddd).padStart(2, '0')}987654321`;
    expect(validateBrazilianPhone(n).valid).toBe(false);
  });
});

describe('maskBrazilianPhone', () => {
  const cases: Array<[string, string]> = [
    ['', ''],
    ['1', '1'],
    ['11', '11'],
    ['119', '(11) 9'],
    ['119876', '(11) 9876'],
    ['1198765', '(11) 9876-5'],
    ['1132234567', '(11) 3223-4567'],
    ['11987654321', '(11) 98765-4321'],
    ['5511987654321', '(11) 98765-4321'],
    ['(11) 98765-4321', '(11) 98765-4321'],
    ['abc11def98765ghi4321', '(11) 98765-4321'],
    ['11987654321999', '(11) 98765-4321'], // trunca em 11 dígitos
  ];
  it.each(cases)('mascara %s -> %s', (input, expected) => {
    expect(maskBrazilianPhone(input)).toBe(expected);
  });
});

describe('validateBrazilianPhone — telefone fixo (item 553)', () => {
  it.each(['1132234567', '113223-4567', '(11) 3223-4567', '+551132234567', '551132234567'])(
    'aceita fixo %s como nao-celular',
    (n) => {
      const r = validateBrazilianPhone(n);
      expect(r.valid).toBe(true);
      if (r.valid) {
        expect(r.e164).toBe('+551132234567');
        expect(r.isMobile).toBe(false);
      }
    },
  );

  it.each(['1122234567', '1132234567', '1142234567', '1152234567'])(
    'aceita fixo com primeiro digito 2 a 5 (%s)',
    (n) => {
      expect(validateBrazilianPhone(n).valid).toBe(true);
    },
  );

  it('celular continua marcado como celular', () => {
    const r = validateBrazilianPhone('11987654321');
    expect(r.valid && r.isMobile).toBe(true);
  });

  it('isValidPhoneKind respeita o papel: remetente aceita fixo, destinatario nao', () => {
    const fixo = validateBrazilianPhone('1132234567');
    expect(isValidPhoneKind(fixo, 'landline')).toBe(true);
    expect(isValidPhoneKind(fixo, 'mobile')).toBe(false);
    expect(isValidPhoneKind(validateBrazilianPhone('bad'), 'landline')).toBe(false);
  });
});
