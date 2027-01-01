import { describe, it, expect, beforeAll } from 'vitest';
import { render, screen } from '@testing-library/react';
import i18n from '@/i18n';
import { MapHistoryPanel } from '../MapHistoryPanel';
import type { TrackingEvent } from '@/hooks/useTrackingHistory';

// E167 — a trajetoria nao sai do sistema. O painel mostra os pontos e o playback,
// mas nao oferece mais CSV nem PDF: o arquivo levava o nome do motorista e os
// enderecos por onde ele passou.

const historico: TrackingEvent[] = [
  {
    id: 'e1',
    order_id: null,
    driver_id: 'd1',
    latitude: -23.5505,
    longitude: -46.6333,
    heading: 90,
    speed: 40,
    created_at: '2027-01-01T10:00:00.000Z',
    event_type: 'TRACK',
  },
];

beforeAll(async () => {
  await i18n.changeLanguage('pt-BR');
});

describe('etapa 167 — historico do mapa sem exportacao', () => {
  it('nao oferece CSV nem PDF do trajeto', () => {
    render(
      <MapHistoryPanel show driverName="Motorista X" history={historico} loading={false} onClose={() => {}} />,
    );
    expect(screen.queryByRole('button', { name: /^csv$/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /^pdf$/i })).toBeNull();
  });

  it('continua mostrando o trajeto quando ha ponto', () => {
    render(
      <MapHistoryPanel show driverName="Motorista X" history={historico} loading={false} onClose={() => {}} />,
    );
    expect(screen.getByText(/Pontos/i)).toBeTruthy();
    expect(screen.queryByText(/Nenhum histórico/i)).toBeNull();
  });
});
