import { describe, expect, it } from 'vitest';
import { janelaBrt, variaveisDoPedido } from '@/hooks/useMessagingOrderVariables';

const PEDIDO = {
  lalamove_id: 'LMV-777',
  pickup_address: 'Rua A, 100',
  delivery_address: 'Av. B, 200',
  customer_name: 'Maria',
  customer_phone: '41999990000',
  pickup_contact_name: 'Joao',
  pickup_contact_phone: '41988887777',
  scheduled_at: '2026-11-24T14:00:00Z',
  estimated_delivery: '2026-11-24T18:30:00Z',
  share_link: 'https://x/abc',
  internal_notes: 'portao 2',
  requires_pod: true,
  pickup_latitude: -23.5613,
  pickup_longitude: -46.6565,
  driver_name: 'Carlos',
};

describe('variaveisDoPedido (etapa 134)', () => {
  it('traduz o pedido para o vocabulario dos templates', () => {
    const variaveis = variaveisDoPedido(PEDIDO, []);
    expect(variaveis.order_number).toBe('LMV-777');
    // Item 796: telefone saiu do grant do operador — a previa mostra so o nome.
    expect(variaveis.pickup_contact).toBe('Joao');
    expect(variaveis.delivery_contact).toBe('Maria');
    expect(variaveis.pickup_location_link).toBe(
      'https://www.google.com/maps/search/?api=1&query=-23.5613,-46.6565',
    );
    expect(variaveis.pod_requirement).toBe('\nComprovante: obrigatorio.');
    expect(variaveis.driver_name).toBe('Carlos');
  });

  it('converte a janela para horario de Sao Paulo', () => {
    expect(janelaBrt('2026-11-24T14:00:00Z')).toBe('24/11 11:00');
    expect(janelaBrt(null)).toBeNull();
  });

  it('ignora coordenada zerada e campo vazio', () => {
    const variaveis = variaveisDoPedido({ pickup_latitude: 0, pickup_longitude: 0, share_link: '  ' }, []);
    expect(variaveis.pickup_location_link).toBeUndefined();
    expect(variaveis.share_link).toBeUndefined();
  });

  it('conta paradas e aponta o proximo stop aberto', () => {
    const variaveis = variaveisDoPedido(PEDIDO, [
      { address: 'Rua A', contact_name: 'Ana', contact_phone: '1', completed_at: '2026-11-24T15:00:00Z', stop_index: 0 },
      { address: 'Rua C, 3', contact_name: 'Bia', contact_phone: '2', completed_at: null, stop_index: 2 },
      { address: 'Rua B', contact_name: 'Caio', contact_phone: '3', completed_at: null, stop_index: 1 },
    ]);
    expect(variaveis.volume_count).toBe(3);
    expect(variaveis.next_stop_address).toBe('Rua B');
    expect(variaveis.next_stop_contact).toBe('Caio - 3');
  });
});
