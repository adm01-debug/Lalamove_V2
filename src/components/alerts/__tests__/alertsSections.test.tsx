import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { Alert } from '@/types';
import { AlertsHeader } from '../AlertsHeader';
import { AlertsStatsCards } from '../AlertsStatsCards';
import { AlertsDetailDialog } from '../AlertsDetailDialog';
import { useAlertsUrlState } from '@/hooks/useAlertsUrlState';

function alert(over: Partial<Alert> = {}): Alert {
  return {
    id: 'a1',
    type: 'MISSING_POD',
    severity: 'CRITICAL',
    title: 'POD ausente',
    message: 'Pedido entregue sem comprovante',
    orderId: 'PED-9',
    isRead: false,
    createdAt: new Date('2026-12-03T10:00:00Z'),
    ...over,
  };
}

describe('AlertsHeader', () => {
  const base = {
    lastUpdated: new Date('2026-12-03T10:00:00Z'),
    isFetching: false,
    onRefresh: vi.fn(),
    onMarkAllRead: vi.fn(),
    unreadCount: 3,
    isMarkingAllRead: false,
  };

  it('dispara a ação global de marcar todos como lidos', () => {
    const onMarkAllRead = vi.fn();
    render(<MemoryRouter><AlertsHeader {...base} onMarkAllRead={onMarkAllRead} /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: /Marcar todos/i }));
    expect(onMarkAllRead).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Monitore eventos críticos/i)).toBeTruthy();
  });

  it('desabilita "Marcar todos" quando não há não lidos', () => {
    render(<MemoryRouter><AlertsHeader {...base} unreadCount={0} /></MemoryRouter>);
    const button = screen.getByRole('button', { name: /Marcar todos/i });
    expect(button).toHaveProperty('disabled', true);
  });

  it('"Configurar" abre as preferências de notificação', async () => {
    // O painel de som usa o Slider do Radix, que precisa de ResizeObserver (ausente no jsdom).
    globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
    render(<MemoryRouter><AlertsHeader {...base} /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: /Configurar/i }));
    expect(await screen.findByText(/Preferências de Notificação/i)).toBeTruthy();
  });
});

describe('AlertsStatsCards', () => {
  it('mostra os quatro totais e filtra ao clicar', () => {
    const onSelect = vi.fn();
    render(
      <AlertsStatsCards total={10} critical={2} warning={3} info={5} severityFilter="ALL" onSelect={onSelect} />,
    );
    expect(screen.getByText('10')).toBeTruthy();
    fireEvent.click(screen.getByText('Total de alertas'));
    expect(onSelect).toHaveBeenCalledWith('ALL');
  });
});

describe('AlertsDetailDialog', () => {
  it('não renderiza conteúdo sem alerta selecionado', () => {
    render(<AlertsDetailDialog alert={null} onClose={vi.fn()} onAcknowledge={vi.fn()} onDismiss={vi.fn()} />);
    expect(screen.queryByText(/POD ausente/)).toBeNull();
  });

  it('reconhece o alerta e fecha', () => {
    const onAcknowledge = vi.fn();
    const onClose = vi.fn();
    render(
      <AlertsDetailDialog alert={alert()} onClose={onClose} onAcknowledge={onAcknowledge} onDismiss={vi.fn()} />,
    );
    expect(screen.getByText(/POD ausente/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reconhecer/i }));
    expect(onAcknowledge).toHaveBeenCalledWith('a1');
    expect(onClose).toHaveBeenCalled();
  });

  it('alerta já reconhecido esconde o botão Reconhecer e permite dispensar', () => {
    const onDismiss = vi.fn();
    render(
      <AlertsDetailDialog
        alert={alert({ acknowledgedAt: new Date('2026-12-03T11:00:00Z') })}
        onClose={vi.fn()}
        onAcknowledge={vi.fn()}
        onDismiss={onDismiss}
      />,
    );
    expect(screen.queryByRole('button', { name: /Reconhecer/i })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Dispensar/i }));
    expect(onDismiss).toHaveBeenCalledWith('a1');
  });
});

describe('useAlertsUrlState', () => {
  function Probe() {
    const state = useAlertsUrlState();
    return (
      <div>
        <span data-testid="severity">{state.severityFilter}</span>
        <span data-testid="group">{state.groupBy}</span>
        <span data-testid="sort">{state.sortBy}</span>
        <span data-testid="view">{state.viewMode}</span>
        <button type="button" onClick={() => state.setSeverityFilter('CRITICAL')}>critico</button>
      </div>
    );
  }

  it('usa os padrões quando a URL não tem parâmetros', () => {
    render(<MemoryRouter initialEntries={['/alertas']}><Probe /></MemoryRouter>);
    expect(screen.getByTestId('severity').textContent).toBe('ALL');
    expect(screen.getByTestId('group').textContent).toBe('severity');
  });

  it('lê os parâmetros da URL', () => {
    render(
      <MemoryRouter initialEntries={['/alertas?severity=WARNING&groupBy=type&sortBy=severity&viewMode=compact']}>
        <Probe />
      </MemoryRouter>,
    );
    expect(screen.getByTestId('severity').textContent).toBe('WARNING');
    expect(screen.getByTestId('group').textContent).toBe('type');
    expect(screen.getByTestId('sort').textContent).toBe('severity');
    expect(screen.getByTestId('view').textContent).toBe('compact');
  });

  it('atualiza o filtro de severidade', () => {
    render(<MemoryRouter initialEntries={['/alertas']}><Probe /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'critico' }));
    expect(screen.getByTestId('severity').textContent).toBe('CRITICAL');
  });
});
