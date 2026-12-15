import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Item 730: no celular o painel de alertas oferece swipe "Ver" e "Dispensar".
 * So `onDismiss` era passado pelo dashboard, entao "Ver" chamava `onView?.()`
 * com undefined e nao fazia nada. Aqui o teste trava o contrato: os dois
 * handlers chegam ao painel e o "Ver" usa o deep link canonico.
 */
const fonte = readFileSync(
  resolve(process.cwd(), 'src/pages/DashboardRedesigned.tsx'),
  'utf8',
);

describe('item 730 — swipe do alerta abre o item', () => {
  it('entrega onView e onDismiss ao painel', () => {
    expect(fonte).toContain('onView={handleViewAlert}');
    expect(fonte).toContain('onDismiss={handleDismissAlert}');
  });

  it('abre o pedido pelo deep link canonico quando o alerta tem orderId', () => {
    expect(fonte).toContain('/orders?highlight=${alert.orderId}');
    expect(fonte).toContain('/alerts?highlight=${alert.id}');
  });
});
