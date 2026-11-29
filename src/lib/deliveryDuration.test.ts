import { describe, expect, it } from 'vitest';
import { MAX_DELIVERY_MINUTES, averageDeliveryMinutes, deliveryDurationMinutes } from './deliveryDuration';

const at = (minutes: number) => new Date(Date.UTC(2026, 11, 1, 12, 0, 0) + minutes * 60000).toISOString();
const base = at(0);

describe('deliveryDurationMinutes', () => {
  it('mede do horario agendado ate a entrega', () => {
    expect(deliveryDurationMinutes({ scheduled_at: base, actual_delivery: at(45) })).toBe(45);
  });

  it('devolve null quando falta um dos horarios', () => {
    expect(deliveryDurationMinutes({ scheduled_at: base })).toBeNull();
    expect(deliveryDurationMinutes({ actual_delivery: base })).toBeNull();
  });

  it('descarta horario invertido em vez de transformar em atraso (Math.abs)', () => {
    expect(deliveryDurationMinutes({ scheduled_at: base, actual_delivery: at(-20) })).toBeNull();
  });

  it('descarta duracao acima do corte e aceita logo abaixo', () => {
    expect(deliveryDurationMinutes({ scheduled_at: base, actual_delivery: at(MAX_DELIVERY_MINUTES) })).toBeNull();
    expect(deliveryDurationMinutes({ scheduled_at: base, actual_delivery: at(MAX_DELIVERY_MINUTES - 1) })).toBe(MAX_DELIVERY_MINUTES - 1);
  });
});

describe('averageDeliveryMinutes', () => {
  it('divide so pelos pedidos com duracao mensuravel', () => {
    const orders = [
      { scheduled_at: base, actual_delivery: at(30) },
      { scheduled_at: base, actual_delivery: at(60) },
      { scheduled_at: base }, // sem entrega: antes puxava a media para baixo
    ];
    expect(averageDeliveryMinutes(orders)).toBe(45);
  });

  it('devolve null sem nenhum pedido mensuravel (tela mostra sem dados)', () => {
    expect(averageDeliveryMinutes([{ scheduled_at: base }])).toBeNull();
    expect(averageDeliveryMinutes([])).toBeNull();
  });
});
