import { describe, expect, it } from 'vitest';
import { linkDoAlerta, linkDoItem, linkDoMotorista, linkDoPedido } from '@/lib/linksCanonicos';

describe('links canonicos (item 511)', () => {
  it('segue o contrato pedido/motorista/item/alerta', () => {
    expect(linkDoPedido('o-1')).toBe('/orders?pedido=o-1');
    expect(linkDoMotorista('d-1')).toBe('/live-map?motorista=d-1');
    expect(linkDoItem('a-1')).toBe('/approvals?item=a-1');
    expect(linkDoAlerta('al-1')).toBe('/alerts?alerta=al-1');
  });

  it('escapa ids reservados', () => {
    expect(linkDoPedido('a/b c')).toBe('/orders?pedido=a%2Fb%20c');
  });
});
