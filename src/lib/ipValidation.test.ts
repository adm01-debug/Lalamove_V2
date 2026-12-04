import { describe, expect, it } from 'vitest';
import { ipWhitelistFormSchema, isValidIpv6, toStoredIp, validateIpOrCidr } from './ipValidation';

describe('isValidIpv6', () => {
  it('aceita o exemplo do proprio formulario e outras formas abreviadas', () => {
    expect(isValidIpv6('2001:db8::1')).toBe(true);
    expect(isValidIpv6('::1')).toBe(true);
    expect(isValidIpv6('::')).toBe(true);
    expect(isValidIpv6('fe80::')).toBe(true);
    expect(isValidIpv6('2001:db8:0:0:0:0:0:1')).toBe(true);
    expect(isValidIpv6('::ffff:192.168.0.1')).toBe(true);
  });

  it('recusa endereco invalido', () => {
    expect(isValidIpv6('2001:db8:::1')).toBe(false);
    expect(isValidIpv6('2001:db8::1::2')).toBe(false);
    expect(isValidIpv6('12345::1')).toBe(false);
    expect(isValidIpv6('fe80::1%eth0')).toBe(false);
    expect(isValidIpv6('2001:db8:1:2:3:4:5:6:7')).toBe(false);
    expect(isValidIpv6('nao-e-ip')).toBe(false);
  });
});

describe('validateIpOrCidr', () => {
  it('aceita IPv4 e IPv6', () => {
    expect(validateIpOrCidr('192.168.1.1')).toEqual({ ok: true, value: '192.168.1.1' });
    expect(validateIpOrCidr(' 2001:db8::1 ')).toEqual({ ok: true, value: '2001:db8::1' });
  });

  it('aceita CIDR dentro do limite de cada familia', () => {
    expect(validateIpOrCidr('10.0.0.0/24')).toEqual({ ok: true, value: '10.0.0.0/24' });
    expect(validateIpOrCidr('2001:db8::/32')).toEqual({ ok: true, value: '2001:db8::/32' });
  });

  it('recusa CIDR fora do limite, IP invalido e vazio', () => {
    expect(validateIpOrCidr('10.0.0.0/33').ok).toBe(false);
    expect(validateIpOrCidr('2001:db8::/129').ok).toBe(false);
    expect(validateIpOrCidr('300.1.1.1').ok).toBe(false);
    expect(validateIpOrCidr('10.0.0.0/abc').ok).toBe(false);
    expect(validateIpOrCidr('')).toEqual({ ok: false, error: 'Informe o IP' });
  });
});

describe('ipWhitelistFormSchema', () => {
  const base = { description: 'Escritorio', cidr_range: '' };

  it('aceita o IPv6 abreviado que o proprio formulario sugere', () => {
    const result = ipWhitelistFormSchema.safeParse({ ...base, ip_address: '2001:db8::1' });
    expect(result.success).toBe(true);
  });

  it('recusa faixa CIDR malformada no campo cidr_range', () => {
    // '192.168.1.0\24' era aceito e gravado; depois estourava 22P02 em is_ip_whitelisted.
    for (const ruim of ['192.168.1.0\\24', 'nao-e-cidr', '10.0.0.0/33', '192.168.1.1']) {
      const result = ipWhitelistFormSchema.safeParse({ ...base, ip_address: '10.0.0.1', cidr_range: ruim });
      expect(result.success, ruim).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toEqual(['cidr_range']);
      }
    }
  });

  it('aceita faixa CIDR valida ou campo vazio', () => {
    for (const ok of ['', '   ', '192.168.1.0/24', '10.0.0.0/8']) {
      const result = ipWhitelistFormSchema.safeParse({ ...base, ip_address: '10.0.0.1', cidr_range: ok });
      expect(result.success, ok).toBe(true);
    }
  });

  it('aponta o erro no campo do IP quando o formato e invalido', () => {
    const result = ipWhitelistFormSchema.safeParse({ ...base, ip_address: '999.1.1.1' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].path).toEqual(['ip_address']);
      expect(result.error.issues[0].message).toContain('2001:db8::1');
    }
  });

  it('continua exigindo descricao', () => {
    const result = ipWhitelistFormSchema.safeParse({ ...base, description: '   ', ip_address: '10.0.0.1' });
    expect(result.success).toBe(false);
  });
});

describe('toStoredIp', () => {
  it('remove espacos e mantem o formato gravavel', () => {
    expect(toStoredIp('  2001:db8::1  ')).toBe('2001:db8::1');
    expect(toStoredIp('10.0.0.0/8')).toBe('10.0.0.0/8');
  });
});
