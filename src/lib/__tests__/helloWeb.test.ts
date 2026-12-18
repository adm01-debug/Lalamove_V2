import { describe, it, expect } from 'vitest';
import { helloBaseUrl, toHelloChamadaUrl } from '@/lib/helloWeb';
import { toChamadaUrl } from '@/lib/phone';

describe('helloBaseUrl', () => {
  it('cai no endereco de producao sem VITE_HELLO_URL', () => {
    expect(helloBaseUrl()).toBe('https://hello-v3.vercel.app');
  });
});

describe('toHelloChamadaUrl', () => {
  it('monta a rota da central so com os digitos do E.164', () => {
    expect(toHelloChamadaUrl('+5511987654321')).toBe(
      'https://hello-v3.vercel.app/calls?tel=5511987654321&origem=lalamove',
    );
  });

  it('leva ref e nome com encode', () => {
    const url = toHelloChamadaUrl('+5511987654321', { ref: 'PV-900', nome: 'Jose & Cia' });
    expect(url).toContain('ref=PV-900');
    expect(url).toContain('nome=Jose+%26+Cia');
  });

  it('omite ref e nome quando nao informados', () => {
    const url = toHelloChamadaUrl('+5511987654321');
    expect(url).not.toContain('ref=');
    expect(url).not.toContain('nome=');
  });
});

describe('toChamadaUrl', () => {
  it('aceita celular e normaliza o numero digitado pelo operador', () => {
    expect(toChamadaUrl('(11) 98765-4321')).toContain('tel=5511987654321');
  });

  it('aceita telefone FIXO — da para ligar, so nao da para mandar WhatsApp', () => {
    expect(toChamadaUrl('1132234567')).toContain('tel=551132234567');
  });

  it('nao duplica o 55 de quem ja vem com o pais', () => {
    expect(toChamadaUrl('+55 11 98765-4321')).toContain('tel=5511987654321');
  });

  it('null para numero invalido, vazio, null e undefined', () => {
    expect(toChamadaUrl('987654')).toBeNull();
    expect(toChamadaUrl('')).toBeNull();
    expect(toChamadaUrl(null)).toBeNull();
    expect(toChamadaUrl(undefined)).toBeNull();
  });

  it('null para celular sem o nono digito', () => {
    expect(toChamadaUrl('1187654321')).toBeNull();
  });
});
