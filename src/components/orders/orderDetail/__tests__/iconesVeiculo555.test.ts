import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { SERVICE_TYPES } from '@/types/lalamove';
import { iconeDoVeiculo, vehicleIcons } from '@/components/orders/orderDetail/constantes';

/**
 * Item 555: o modal do pedido mostrava 8 icones; a Lalamove Brasil vende 14
 * servicos (`SERVICE_TYPES`). O teste trava a cobertura completa para nao
 * voltar a ficar defasado quando o catalogo crescer.
 */
describe('ícones de veículo do detalhe do pedido (item 555)', () => {
  it('cobre os 14 serviceTypes do catálogo', () => {
    const faltando = SERVICE_TYPES.filter((tipo) => !vehicleIcons[tipo]);
    expect(faltando).toEqual([]);
    expect(SERVICE_TYPES).toHaveLength(14);
  });

  it('mantém os valores legados que o banco grava', () => {
    for (const legado of ['MOTORCYCLE', 'CAR', 'VAN', 'TRUCK']) {
      expect(vehicleIcons[legado], legado).toBeTruthy();
    }
  });

  it('cai no carro quando o tipo é desconhecido ou vazio', () => {
    expect(iconeDoVeiculo('NAO_EXISTE')).toBe('🚗');
    expect(iconeDoVeiculo(null)).toBe('🚗');
    expect(iconeDoVeiculo(undefined)).toBe('🚗');
    expect(iconeDoVeiculo('LALAGO')).toBe(vehicleIcons.LALAGO);
  });
});

describe('botão "Contatar via WhatsApp" (item 555)', () => {
  const fonte = readFileSync(
    resolve(__dirname, '../GuardianIntelligenceSection.tsx'),
    'utf8',
  );

  it('abre a conversa de verdade em vez de só mostrar toast', () => {
    expect(fonte).toContain("from '@/lib/phone'");
    expect(fonte).toContain('window.open(url');
    // o antigo era `onClick={() => toast.info(...)}`
    expect(fonte).not.toMatch(/onClick=\{\(\) => toast\.info\(`Contatando fornecedor/);
  });

  it('avisa o operador quando o telefone não serve para WhatsApp', () => {
    expect(fonte).toContain('toast.error(');
  });
});