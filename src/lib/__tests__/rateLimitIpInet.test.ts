// `blocked_ips.ip_address` e `ip_whitelist.ip_address` sao coluna INET no
// Postgres (conferido em producao). A tela de rate limit aceitava qualquer
// texto nao vazio e mandava direto para o insert; "abc" voltava como erro de
// cast do banco. Estes casos travam o formato antes da chamada.
import { describe, it, expect } from 'vitest';
import { validateIpOrCidr } from '../ipValidation';

describe('rate limit: endereco antes do insert em coluna INET', () => {
  it.each(['192.168.1.1', '2001:db8::1', '10.0.0.0/24', '  172.16.0.1  ', '::1'])(
    'aceita %s',
    (entrada) => {
      const r = validateIpOrCidr(entrada);
      expect(r.ok).toBe(true);
      if (r.ok) expect(r.value.trim()).toBe(r.value);
    },
  );

  it.each(['abc', '999.1.1.1', '192.168.1', '10.0.0.0/40', '', '   '])(
    'recusa %s e devolve mensagem para a tela',
    (entrada) => {
      const r = validateIpOrCidr(entrada);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error.length).toBeGreaterThan(0);
    },
  );

  it('normaliza o que vai para o banco (sem espacos nas pontas)', () => {
    const r = validateIpOrCidr('  192.168.0.10/24 ');
    expect(r).toEqual({ ok: true, value: '192.168.0.10/24' });
  });

  it('cidr_range exige barra e prefixo valido', () => {
    const semBarra = validateIpOrCidr('10.0.0.1');
    expect(semBarra.ok).toBe(true);
    if (semBarra.ok) expect(semBarra.value.indexOf('/')).toBe(-1);

    const invalida = validateIpOrCidr('10.0.0.0/99');
    expect(invalida.ok).toBe(false);
  });
});
