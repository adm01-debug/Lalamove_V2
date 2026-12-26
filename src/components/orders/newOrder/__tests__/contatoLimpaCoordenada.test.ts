// Trocar o remetente/destinatario por um contato salvo troca o TEXTO do
// endereco, mas o contato nao guarda coordenada. Sem limpar `pickupGeo`/
// `deliveryGeo`, a cotacao e o pedido saiam no ponto do endereco anterior — o
// operador ve o endereco novo na tela e o motorista vai no antigo.
import { describe, expect, it, beforeEach, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';

vi.mock('@/hooks/useRascunhoPedido', () => ({
  useRascunhoPedido: () => ({ rascunhoSalvoEm: null, esquecerRascunho: vi.fn() }),
}));

import { useNewOrderForm } from '../useNewOrderForm';
import type { GeoAddress } from '@/hooks/useGeoSearch';
import type { Contact } from '@/hooks/useContacts';

const geo = (formatted: string): GeoAddress => ({
  formatted,
  place_id: 'p1',
  location: { lat: -25.43, lng: -49.27 },
  components: { city: 'Curitiba', state: 'PR' },
  provider: 'mapbox',
});

const contato = (address?: string): Contact => ({
  id: 'c1',
  owner_id: 'u1',
  name: 'Fulano',
  phone_e164: '+5541999998888',
  address: address ?? null,
  kind: 'both',
  usage_count: 1,
  last_used_at: '2026-12-26T00:00:00Z',
});

describe('applyContact x coordenada do autocomplete', () => {
  beforeEach(() => localStorage.clear());

  it('contato COM endereco zera a coordenada da coleta', () => {
    const { result } = renderHook(() => useNewOrderForm());
    act(() => result.current.setPickupGeo(geo('Rua Antiga, 100')));
    expect(result.current.pickupGeo).not.toBeNull();

    act(() => result.current.applyContact('sender', contato('Rua Nova, 200')));

    expect(result.current.form.pickupAddress).toBe('Rua Nova, 200');
    expect(result.current.pickupGeo).toBeNull();
  });

  it('contato COM endereco zera a coordenada da entrega', () => {
    const { result } = renderHook(() => useNewOrderForm());
    act(() => result.current.setDeliveryGeo(geo('Rua Antiga, 100')));

    act(() => result.current.applyContact('recipient', contato('Rua Nova, 200')));

    expect(result.current.form.deliveryAddress).toBe('Rua Nova, 200');
    expect(result.current.deliveryGeo).toBeNull();
  });

  it('contato SEM endereco preserva a coordenada (o texto nao mudou)', () => {
    const { result } = renderHook(() => useNewOrderForm());
    const ponto = geo('Rua Antiga, 100');
    act(() => result.current.setPickupGeo(ponto));

    act(() => result.current.applyContact('sender', contato()));

    expect(result.current.pickupGeo).toEqual(ponto);
    expect(result.current.form.senderName).toBe('Fulano');
  });
});
