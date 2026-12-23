import { describe, expect, it } from 'vitest';

import { toConversaUrl } from '@/lib/phone';
import { toZappConversaUrl, zappBaseUrl } from '@/lib/zappWeb';

describe('zappBaseUrl', () => {
  it('usa o endereço de produção quando VITE_ZAPP_URL não está definida', () => {
    expect(zappBaseUrl()).toBe('https://zapp-web-v2.vercel.app');
  });
});

describe('toZappConversaUrl', () => {
  it('monta a rota da inbox com a chave do contato', () => {
    const url = toZappConversaUrl('+5511999998888');
    expect(url).toBe(
      'https://zapp-web-v2.vercel.app/?view=inbox&telefone=5511999998888&origem=lalamove',
    );
  });

  it('leva o texto pronto e a referência do pedido', () => {
    const url = toZappConversaUrl('+5511999998888', { texto: 'Motorista a caminho', ref: 'ped-1' });
    expect(url).toContain('ref=ped-1');
    expect(url).toContain('texto=Motorista+a+caminho');
  });

  it('ignora texto em branco', () => {
    expect(toZappConversaUrl('+5511999998888', { texto: '   ' })).not.toContain('texto=');
  });

  it('corta o texto em 2000 caracteres', () => {
    const url = toZappConversaUrl('+5511999998888', { texto: 'a'.repeat(2500) }) ?? '';
    const texto = new URL(url).searchParams.get('texto') ?? '';
    expect(texto).toHaveLength(2000);
  });

  it('devolve null sem dígitos', () => {
    expect(toZappConversaUrl('+')).toBeNull();
  });
});

describe('toConversaUrl', () => {
  it('aponta para o Zapp, não para o wa.me', () => {
    const url = toConversaUrl('11999998888');
    expect(url).toBe(
      'https://zapp-web-v2.vercel.app/?view=inbox&telefone=5511999998888&origem=lalamove',
    );
    expect(url).not.toContain('wa.me');
  });

  it('aceita o número já com DDI e mantém uma única chave', () => {
    expect(toConversaUrl('+55 11 99999-8888')).toContain('telefone=5511999998888');
  });

  it('inclui a mensagem quando informada', () => {
    const url = toConversaUrl('11999998888', 'Olá!') ?? '';
    expect(new URL(url).searchParams.get('texto')).toBe('Olá!');
  });

  it('devolve null para telefone inválido', () => {
    expect(toConversaUrl('1133334444')).toBeNull();
    expect(toConversaUrl('')).toBeNull();
  });
});
