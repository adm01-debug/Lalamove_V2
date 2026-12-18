import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type {
  ComparisonSummary,
  CostSummary,
  DailyComparisonPoint,
  DailyPoint,
  GeoRow,
  PerformanceSummary,
} from '@/hooks/useAdvancedReports';
import { DEFAULT_FILTERS } from '@/hooks/useAdvancedReports';
import type { ReportPreset } from '@/hooks/useReportPresets';
import { ReportsHeader } from '../ReportsHeader';
import { ReportsFilters } from '../ReportsFilters';
import { ReportsComparisonCard } from '../ReportsComparisonCard';
import { ReportsCostTab } from '../ReportsCostTab';
import { ReportsPerformanceTab } from '../ReportsPerformanceTab';
import { ReportsGeographyTab } from '../ReportsGeographyTab';
import { fmtCurrency } from '../constantes';
import { CompareStat, KpiCard } from '../StatsCards';
import { PackageCheck } from 'lucide-react';

const cost: CostSummary = {
  totalCost: 1234.5,
  avgCost: 61.7,
  costPerKm: 3.2,
  currency: 'BRL',
  byGroup: [{ label: 'DEP1', count: 20, total: 1234.5, avg: 61.7, percentage: 100 }],
};

const performance: PerformanceSummary = {
  total: 20,
  completed: 15,
  cancelled: 2,
  completionRate: 75,
  cancellationRate: 10,
  avgDuration: 32,
  avgDelay: 6,
  onTimeRate: 90,
  podComplianceRate: 80,
};

const comparison: ComparisonSummary = {
  hasPrevious: true,
  current: { deliveries: 20, totalCost: 1234.5, onTimeRate: 90, cancellationRate: 10 },
  previous: { deliveries: 10, totalCost: 1000, onTimeRate: 80, cancellationRate: 12 },
  deltas: { deliveries: 100, totalCost: 23.5, onTimeRate: 10, cancellationRate: -2 },
};

const daily: DailyPoint[] = [{ date: '03/12', deliveries: 5, cost: 300, avgDelay: 4 }];

const dailyComparison: DailyComparisonPoint[] = [
  { label: 'Dia 1', current: 5, previous: 3, currentCost: 300, previousCost: 200 },
];

const geography: GeoRow[] = [
  { region: 'São Paulo', count: 12, totalCost: 900, avgDistanceKm: 8.4, avgDelay: 5, onTimeRate: 92 },
];

describe('fmtCurrency', () => {
  it('formata em reais e trata valor zero', () => {
    expect(fmtCurrency(0)).toContain('0,00');
    expect(fmtCurrency(1234.5)).toContain('1.234,50');
  });
});

describe('StatsCards', () => {
  it('KpiCard mostra rótulo, valor e dica', () => {
    render(<KpiCard icon={PackageCheck} label="Entregas" value="20" hint="15 concluídas" />);
    expect(screen.getByText('Entregas')).toBeTruthy();
    expect(screen.getByText('20')).toBeTruthy();
    expect(screen.getByText('15 concluídas')).toBeTruthy();
  });

  it('CompareStat sinaliza alta e baixa com semântica de "bom"', () => {
    const { container: up } = render(<CompareStat label="Entregas" current="20" delta={10} suffix="%" positiveIsGood />);
    expect(up.textContent).toContain('+10%');
    const { container: down } = render(<CompareStat label="Custo" current="20" delta={-5} suffix="%" positiveIsGood={false} />);
    expect(down.textContent).toContain('-5%');
    const { container: flat } = render(<CompareStat label="Ponto" current="1" delta={0} suffix=" pts" positiveIsGood />);
    expect(flat.textContent).toContain('0 pts');
  });
});

describe('ReportsHeader', () => {
  it('dispara cada exportação e a atualização', () => {
    const handlers = {
      onRefresh: vi.fn(),
      onExportCSV: vi.fn(),
      onExportExcel: vi.fn(),
      onExportJSON: vi.fn(),
      onExportPDF: vi.fn(),
    };
    render(<ReportsHeader refreshing={false} {...handlers} />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Relatórios Avançados');
    ['CSV', 'Excel', 'JSON', 'PDF'].forEach((label, i) => {
      const keys = ['onExportCSV', 'onExportExcel', 'onExportJSON', 'onExportPDF'] as const;
      fireEvent.click(screen.getByRole('button', { name: new RegExp(label, 'i') }));
      expect(handlers[keys[i]]).toHaveBeenCalledTimes(1);
    });
    fireEvent.click(screen.getByRole('button', { name: /Atualizar/i }));
    expect(handlers.onRefresh).toHaveBeenCalledTimes(1);
  });
});

describe('ReportsFilters', () => {
  const base = {
    filters: DEFAULT_FILTERS,
    setFilter: vi.fn(),
    filterOptions: {
      statuses: ['COMPLETED'],
      vehicles: ['CAR'],
      departments: ['DEP1'],
      costCenters: ['CC1'],
      drivers: ['João'],
    },
    activeFilterCount: 1,
    resetFilters: vi.fn(),
    presets: [] as ReportPreset[],
    deletePreset: vi.fn(),
    applyPreset: vi.fn(),
    presetName: '',
    setPresetName: vi.fn(),
    onSavePreset: vi.fn(),
  };

  it('mostra o contador de filtros ativos e limpa', () => {
    const resetFilters = vi.fn();
    render(<ReportsFilters {...base} resetFilters={resetFilters} />);
    fireEvent.click(screen.getByRole('button', { name: /Limpar/i }));
    expect(resetFilters).toHaveBeenCalledTimes(1);
  });

  it('não mostra "Limpar" sem filtros ativos', () => {
    render(<ReportsFilters {...base} activeFilterCount={0} />);
    expect(screen.queryByRole('button', { name: /Limpar/i })).toBeNull();
    expect(screen.getByText(/Nenhum preset salvo/i)).toBeTruthy();
  });

  it('busca altera o filtro de texto', () => {
    const setFilter = vi.fn();
    render(<ReportsFilters {...base} setFilter={setFilter} />);
    fireEvent.change(screen.getByPlaceholderText(/Buscar cliente/i), { target: { value: 'acme' } });
    expect(setFilter).toHaveBeenCalledWith('search', 'acme');
  });

  it('aplica preset salvo ao clicar', () => {
    const applyPreset = vi.fn();
    render(
      <ReportsFilters
        {...base}
        presets={[{ id: 'p1', name: 'Meu preset', filters: DEFAULT_FILTERS, createdAt: '2026-12-08T00:00:00.000Z' }]}
        applyPreset={applyPreset}
      />,
    );
    fireEvent.click(screen.getByText('Meu preset'));
    expect(applyPreset).toHaveBeenCalledWith(DEFAULT_FILTERS);
  });
});

describe('ReportsComparisonCard', () => {
  it('sem período anterior mostra aviso', () => {
    render(
      <ReportsComparisonCard
        comparison={{ ...comparison, hasPrevious: false }}
        currency="BRL"
        period="30"
      />,
    );
    expect(screen.getByText(/Sem dados no período anterior/i)).toBeTruthy();
  });

  it('com período anterior mostra as quatro comparações', () => {
    render(<ReportsComparisonCard comparison={comparison} currency="BRL" period="30" />);
    expect(screen.getByText(/Entregas/)).toBeTruthy();
    expect(screen.getByText(/Cancelamento/)).toBeTruthy();
  });
});

describe('ReportsCostTab', () => {
  it('mostra a tabela de custos', () => {
    render(<ReportsCostTab cost={cost} daily={daily} />);
    expect(screen.getByText('DEP1')).toBeTruthy();
    expect(screen.getByText('100%')).toBeTruthy();
  });

  it('sem grupos mostra estado vazio', () => {
    render(<ReportsCostTab cost={{ ...cost, byGroup: [] }} daily={[]} />);
    expect(screen.getByText(/Sem dados de custo/i)).toBeTruthy();
  });
});

describe('ReportsPerformanceTab', () => {
  it('mostra os KPIs e a série comparativa', () => {
    render(
      <ReportsPerformanceTab
        performance={performance}
        daily={daily}
        statusPie={[{ name: 'Concluídas', value: 15 }]}
        comparison={comparison}
        compareMetric="deliveries"
        setCompareMetric={vi.fn()}
        compareDelta={12.5}
        dailyComparison={dailyComparison}
      />,
    );
    expect(screen.getByText('75%')).toBeTruthy();
    expect(screen.getByText('+12.5%')).toBeTruthy();
  });

  it('sem período anterior explica a ausência de comparação', () => {
    render(
      <ReportsPerformanceTab
        performance={performance}
        daily={daily}
        statusPie={[]}
        comparison={{ ...comparison, hasPrevious: false }}
        compareMetric="cost"
        setCompareMetric={vi.fn()}
        compareDelta={0}
        dailyComparison={[]}
      />,
    );
    expect(screen.getByText(/Sem dados suficientes do período anterior/i)).toBeTruthy();
  });

  it('alterna a métrica da comparação', () => {
    const setCompareMetric = vi.fn();
    render(
      <ReportsPerformanceTab
        performance={performance}
        daily={daily}
        statusPie={[]}
        comparison={comparison}
        compareMetric="deliveries"
        setCompareMetric={setCompareMetric}
        compareDelta={0}
        dailyComparison={dailyComparison}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Custo' }));
    expect(setCompareMetric).toHaveBeenCalledWith('cost');
  });
});

describe('ReportsGeographyTab', () => {
  const geoResolution = { regions: {}, total: 0, pending: 0, isResolving: false } as React.ComponentProps<typeof ReportsGeographyTab>['geoResolution'];

  it('mostra regiões e indicadores', () => {
    render(
      <ReportsGeographyTab
        geoResolution={geoResolution}
        geoPoints={[{ lat: -23.5, lng: -46.6, cost: 100, delay: 2 }]}
        heatMetric="volume"
        setHeatMetric={vi.fn()}
        geography={geography}
        currency="BRL"
      />,
    );
    expect(screen.getAllByText('São Paulo').length).toBeGreaterThan(0);
    expect(screen.getByText('92%')).toBeTruthy();
  });

  it('sem dados mostra estado vazio e progresso de resolução', () => {
    render(
      <ReportsGeographyTab
        geoResolution={{ regions: {}, total: 10, pending: 4, isResolving: true } as React.ComponentProps<typeof ReportsGeographyTab>['geoResolution']}
        geoPoints={[]}
        heatMetric="cost"
        setHeatMetric={vi.fn()}
        geography={[]}
        currency="BRL"
      />,
    );
    expect(screen.getByText(/Resolvendo regiões precisas/i)).toBeTruthy();
    expect(screen.getByText(/Sem dados geográficos/i)).toBeTruthy();
  });
});
