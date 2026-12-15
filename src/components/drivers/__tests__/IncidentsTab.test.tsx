import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { IncidentsTab } from '../DriverProfileTabs';

const useDriverIncidents = vi.fn();
vi.mock('@/hooks/useIncidents', () => ({
  useDriverIncidents: (id: string) => useDriverIncidents(id),
}));

const base = { isLoading: false, isError: false, error: null, refetch: vi.fn() };

describe('IncidentsTab (perfil do motorista)', () => {
  beforeEach(() => useDriverIncidents.mockReset());

  it('busca os incidentes do motorista e lista tipo, severidade e status', () => {
    useDriverIncidents.mockReturnValue({
      ...base,
      data: [
        {
          id: 'i1', driverId: 'd1', type: 'LATE_DELIVERY', severity: 'HIGH',
          description: 'Entregou 2h depois', resolved: false, resolutionNotes: null,
          createdAt: new Date('2026-12-10T12:00:00Z'),
        },
      ],
    });
    render(<IncidentsTab driverId="d1" />);
    expect(useDriverIncidents).toHaveBeenCalledWith('d1');
    expect(screen.getByText('Atraso na Entrega')).toBeTruthy();
    expect(screen.getByText('Alta')).toBeTruthy();
    expect(screen.getByText('Pendente')).toBeTruthy();
    expect(screen.getByText('Entregou 2h depois')).toBeTruthy();
  });

  it('mostra estado vazio quando o motorista não tem incidentes', () => {
    useDriverIncidents.mockReturnValue({ ...base, data: [] });
    render(<IncidentsTab driverId="d1" />);
    expect(screen.getByText(/Nenhum incidente registrado/i)).toBeTruthy();
  });

  it('mostra erro com opção de tentar novamente', () => {
    useDriverIncidents.mockReturnValue({ ...base, data: undefined, isError: true, error: new Error('falhou') });
    render(<IncidentsTab driverId="d1" />);
    expect(screen.getByText(/Não foi possível carregar os incidentes/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Tentar novamente/i })).toBeTruthy();
  });
});
