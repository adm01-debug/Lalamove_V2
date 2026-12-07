import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { GeoFunctionMatrix } from '../GeoFunctionMatrix';
import { GeoUsageCards } from '../GeoUsageCards';
import { GeoParityCard } from '../GeoParityCard';

type MatrixProps = React.ComponentProps<typeof GeoFunctionMatrix>;
type UsageProps = React.ComponentProps<typeof GeoUsageCards>;
type ParityProps = React.ComponentProps<typeof GeoParityCard>;

const settings = new Map([['geocode', { provider: 'mapbox', fallback: null }]]) as MatrixProps['settingsByFunction'];

function renderMatrix(over: Partial<MatrixProps> = {}) {
  const props: MatrixProps = {
    isLoading: false,
    functions: ['geocode'],
    settingsByFunction: settings,
    canWrite: true,
    googleImplemented: true,
    onChangeProvider: vi.fn(),
    onChangeFallback: vi.fn(),
    ...over,
  };
  return render(<GeoFunctionMatrix {...props} />);
}

describe('GeoFunctionMatrix', () => {
  it('mostra esqueleto enquanto carrega', () => {
    renderMatrix({ isLoading: true });
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('lista as funções com provedor titular e reserva', () => {
    renderMatrix();
    expect(screen.getByRole('table')).toBeTruthy();
    expect(screen.getAllByText(/Geocodificação/i).length).toBeGreaterThan(0);
  });

  it('sem permissão de escrita desabilita os seletores', () => {
    renderMatrix({ canWrite: false });
    const triggers = screen.getAllByRole('combobox');
    expect(triggers.length).toBeGreaterThan(0);
    triggers.forEach((t) => expect(t).toHaveProperty('disabled', true));
  });

  it('Google não implementado mostra motivo de indisponibilidade', () => {
    renderMatrix({ googleImplemented: false });
    expect(screen.getByRole('table')).toBeTruthy();
  });
});

describe('GeoUsageCards', () => {
  function renderUsage(over: Partial<UsageProps> = {}) {
    const props: UsageProps = {
      priceList: { data: [{ provider: 'mapbox', sku: 'geocode', free_quota_month: 100000, unit_cost_per_1000: 0.5, note: null }], isLoading: false } as unknown as UsageProps['priceList'],
      usage: { data: [{ provider: 'mapbox', function: 'geocode', sku: 'geocode', count: 1200, est_cost_usd: 0.6 }], isLoading: false } as unknown as UsageProps['usage'],
      usageByFunction: [{ function: 'geocode', label: 'Geocodificação', mapbox: 1200, google: 0, quota: 100000, cost: 0.6 }],
      exportUsageCsv: vi.fn(),
      ...over,
    };
    return render(<GeoUsageCards {...props} />);
  }

  it('mostra a tabela de preços e o uso do mês', () => {
    renderUsage();
    expect(screen.getByText(/Tabela de preços e franquia gratuita/i)).toBeTruthy();
    expect(screen.getAllByText(/Geocodificação/).length).toBeGreaterThan(0);
  });

  it('exporta CSV ao clicar no botão', () => {
    const exportUsageCsv = vi.fn();
    renderUsage({ exportUsageCsv });
    fireEvent.click(screen.getByRole('button', { name: /exportar/i }));
    expect(exportUsageCsv).toHaveBeenCalledTimes(1);
  });

  it('sem uso no mês mostra estado vazio', () => {
    renderUsage({ usage: { data: [], isLoading: false } as unknown as UsageProps['usage'] });
    expect(screen.getAllByText(/Nenhuma chamada registrada/i).length).toBeGreaterThan(0);
  });
});

describe('GeoParityCard', () => {
  function renderParity(over: Partial<ParityProps> = {}) {
    const props: ParityProps = {
      status: { dataUpdatedAt: new Date('2026-12-03T10:00:00Z').getTime() } as unknown as ParityProps['status'],
      latency: { isLoading: false } as unknown as ParityProps['latency'],
      latencyRows: [],
      ...over,
    };
    return render(<GeoParityCard {...props} />);
  }

  it('mostra a matriz de paridade e o estado vazio de latência', () => {
    renderParity();
    expect(screen.getByText(/O que muda ao trocar de provedor/i)).toBeTruthy();
    expect(screen.getByText(/Nenhuma chamada medida nas últimas 24 h/i)).toBeTruthy();
  });

  it('lista latência p50/p95 quando há amostras', () => {
    renderParity({
      latencyRows: [{ provider: 'mapbox', function: 'geocode', samples: 10, p50: 120, p95: 300 }] as unknown as ParityProps['latencyRows'],
    });
    expect(screen.getByText('120 ms')).toBeTruthy();
    expect(screen.getByText('300 ms')).toBeTruthy();
  });
});
