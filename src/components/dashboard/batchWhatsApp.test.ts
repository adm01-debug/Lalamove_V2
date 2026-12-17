import { describe, expect, it } from 'vitest';
import type { Order } from '@/types';
import { destinatariosDoLote, textoDaColeta } from './batchWhatsApp';

function pedido(over: Partial<Order>): Order {
  return { internalOrderId: 'P-1', lalamoveId: 'L-1', ...over } as Order;
}

describe('A-FE-06: envio em lote do WhatsApp', () => {
  it('nunca usa o telefone do cliente no lugar do fornecedor', () => {
    const { destinatarios, semContato } = destinatariosDoLote([
      pedido({ internalOrderId: 'P-1', customerPhone: '11999999999' }),
    ]);
    expect(destinatarios).toHaveLength(0);
    expect(semContato).toBe(1);
  });

  it('manda so para quem tem contato de fornecedor', () => {
    const { destinatarios, semContato } = destinatariosDoLote([
      pedido({ internalOrderId: 'P-1', supplierContact: '1133334444' }),
      pedido({ internalOrderId: 'P-2', customerPhone: '11999999999' }),
    ]);
    expect(destinatarios.map((d) => d.phone)).toEqual(['1133334444']);
    expect(semContato).toBe(1);
  });

  it('contato em branco conta como ausente', () => {
    const { destinatarios, semContato } = destinatariosDoLote([
      pedido({ supplierContact: '   ' }),
    ]);
    expect(destinatarios).toHaveLength(0);
    expect(semContato).toBe(1);
  });

  it('o rotulo do aviso usa o id interno', () => {
    const { destinatarios } = destinatariosDoLote([
      pedido({ internalOrderId: 'P-9', lalamoveId: 'L-9', supplierContact: '1133334444' }),
    ]);
    expect(destinatarios[0].rotulo).toBe('P-9');
  });

  it('o texto nomeia o motorista e o pedido', () => {
    const texto = textoDaColeta(
      pedido({ internalOrderId: 'P-7', driverName: 'Carlos' }),
    );
    expect(texto).toContain('Carlos');
    expect(texto).toContain('P-7');
  });

  it('sem motorista atribuido o texto nao fica quebrado', () => {
    expect(textoDaColeta(pedido({}))).toContain('atribuído');
  });
});
