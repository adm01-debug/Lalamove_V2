import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { startOfDay, endOfDay, subDays } from 'date-fns';
import { DollarSign, Gauge, Loader2, MapPin, PackageCheck } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  useAdvancedReports, DEFAULT_FILTERS, type AdvancedReportFilters,
} from '@/hooks/useAdvancedReports';
import { usePerformanceAgregada } from '@/hooks/advancedReports/usePerformanceAgregada';
import { MAX_PAGES } from '@/hooks/advancedReports/tipos';
import { useReportPresets } from '@/hooks/useReportPresets';
import { DataErrorBanner } from '@/components/ui/data-error-banner';
import { exportToCSV, exportToJSON, exportToPDFText } from '@/lib/exportUtils';
import { formatDateTime } from '@/lib/format';
import {
  containerVariants, fmtCurrency, itemVariants, STATUS_LABELS, VEHICLE_LABELS,
} from './advancedReports/constantes';
import { codigoSeguro, regiaoSegura, ufDoEndereco } from '@/lib/saidaSegura';
import { KpiCard } from './advancedReports/StatsCards';
import { ReportsHeader } from './advancedReports/ReportsHeader';
import { ReportsFilters } from './advancedReports/ReportsFilters';
import { ReportsComparisonCard } from './advancedReports/ReportsComparisonCard';
import { ReportsCostTab } from './advancedReports/ReportsCostTab';
import { ReportsPerformanceTab } from './advancedReports/ReportsPerformanceTab';
import { ReportsGeographyTab } from './advancedReports/ReportsGeographyTab';
import { useSearchParamsState } from '@/hooks/useSearchParamsState';

export default function AdvancedReportsPage() {
  const [aba, setAba] = useSearchParamsState<string>('aba', 'cost', ['cost', 'performance', 'geography'] as const);
  const [filters, setFilters] = useState<AdvancedReportFilters>(DEFAULT_FILTERS);
  const [presetName, setPresetName] = useState('');
  const [compareMetric, setCompareMetric] = useState<'deliveries' | 'cost'>('deliveries');
  const [heatMetric, setHeatMetric] = useState<'volume' | 'cost' | 'delay'>('volume');
  const { presets, savePreset, deletePreset } = useReportPresets();
  const {
    loading, refreshing, error, fetchData, filterOptions, filteredRows,
    cost, performance: performanceLocal, geography, daily, dailyComparison, comparison, geoResolution, geoPoints,
  } = useAdvancedReports(filters);

  const setFilter = <K extends keyof AdvancedReportFilters>(key: K, value: AdvancedReportFilters[K]) =>
    setFilters((prev) => ({ ...prev, [key]: value }));

  // Mesma janela que `useAdvancedReports` usa para buscar as linhas. Serve para
  // pedir ao banco os KPIs de Performance ja agregados.
  const { deIso, ateIso } = useMemo(() => {
    const dias = parseInt(filters.period, 10) || 30;
    const agora = new Date();
    return {
      deIso: startOfDay(subDays(agora, dias)).toISOString(),
      ateIso: endOfDay(agora).toISOString(),
    };
  }, [filters.period]);
  const { performance: performanceAgregada } = usePerformanceAgregada(deIso, ateIso);

  // Com filtro ativo o banco nao sabe quais linhas sobraram (rota, motorista,
  // status, veiculo), entao o calculo local e o que vale. Sem filtro, a RPC
  // descreve o periodo inteiro mesmo que a paginacao tenha truncado em MAX_PAGES.
  const temFiltroAtivo = filters.driver !== 'all' || filters.status !== 'all'
    || filters.vehicleType !== 'all' || filters.costCenter !== 'all'
    || filters.department !== 'all' || filters.urgency !== 'all'
    || filters.search.trim() !== '' || filters.costMin !== '' || filters.costMax !== '';
  const performance = !temFiltroAtivo && performanceAgregada ? performanceAgregada : performanceLocal;
  const linhasTruncadas = filteredRows.length >= MAX_PAGES * 1000;

  // Variação percentual total da métrica selecionada (atual vs. anterior).
  const compareDelta = useMemo(() => {
    const curKey = compareMetric === 'deliveries' ? 'current' : 'currentCost';
    const prevKey = compareMetric === 'deliveries' ? 'previous' : 'previousCost';
    const curTotal = dailyComparison.reduce((a, p) => a + p[curKey], 0);
    const prevTotal = dailyComparison.reduce((a, p) => a + p[prevKey], 0);
    if (prevTotal === 0) return curTotal > 0 ? 100 : 0;
    return Math.round(((curTotal - prevTotal) / prevTotal) * 1000) / 10;
  }, [dailyComparison, compareMetric]);

  const activeFilterCount = useMemo(() => {
    let n = 0;
    if (filters.status !== 'all') n++;
    if (filters.vehicleType !== 'all') n++;
    if (filters.costCenter !== 'all') n++;
    if (filters.department !== 'all') n++;
    if (filters.driver !== 'all') n++;
    if (filters.urgency !== 'all') n++;
    if (filters.search.trim()) n++;
    if (filters.costMin.trim()) n++;
    if (filters.costMax.trim()) n++;
    return n;
  }, [filters]);

  const resetFilters = () =>
    setFilters((prev) => ({ ...DEFAULT_FILTERS, period: prev.period }));

  const handleSavePreset = () => {
    if (!presetName.trim()) return;
    savePreset(presetName, filters);
    setPresetName('');
  };

  const buildDetailRows = () =>
    filteredRows.map((r) => ({
      Pedido: codigoSeguro(r.internal_order_id) || r.lalamove_id || r.id,
      Status: STATUS_LABELS[r.status] || r.status,
      Veiculo: VEHICLE_LABELS[r.vehicle_type || ''] || r.vehicle_type || '',
      Departamento: codigoSeguro(r.department),
      'Centro de Custo': codigoSeguro(r.cost_center),
      'Custo': r.total_cost ?? '',
      Moeda: r.currency || '',
      'Distancia (km)': r.distance_meters ? (r.distance_meters / 1000).toFixed(1) : '',
      'Duracao (min)': r.duration_minutes ?? '',
      'Atraso (min)': r.delay_minutes ?? '',
      Urgente: r.is_urgent ? 'Sim' : 'Não',
      Data: formatDateTime(r.created_at),
    }));
  // E167 — cliente, motorista e endereco de entrega ficam fora do arquivo:
  // o detalhe por pedido e para conferir custo e prazo, nao para levar pessoas.
  // Departamento e centro de custo sao texto aberto no banco: so sai o codigo.
  const custoParaArquivo = () => ({
    ...cost,
    byGroup: cost.byGroup.map((g, i) => ({
      ...g,
      label: g.label === 'Sem centro de custo' ? g.label : codigoSeguro(g.label) || `Grupo ${i + 1}`,
    })),
  });

  // Regiao geocodificada sai como esta; a tirada do endereco digitado (ou com
  // cara de endereco) sai so com o estado.
  const geografiaParaArquivo = () =>
    geography.map(({ doEndereco, region, ...g }) => ({
      region: (!doEndereco && regiaoSegura(region)) || ufDoEndereco(region) || 'Região não identificada',
      ...g,
    }));

  // Do filtro sai o que foi escolhido em lista; nome de motorista e busca
  // digitada viram apenas "havia filtro".
  const filtrosParaArquivo = () => ({
    period: filters.period,
    status: filters.status,
    vehicleType: filters.vehicleType,
    urgency: filters.urgency,
    comFiltroDeMotorista: filters.driver !== 'all',
    comBusca: filters.search.trim() !== '',
    comFiltroDeCentroDeCusto: filters.costCenter !== 'all',
    comFiltroDeDepartamento: filters.department !== 'all',
    comFaixaDeCusto: filters.costMin !== '' || filters.costMax !== '',
  });

  const handleExportCSV = () => {
    exportToCSV(buildDetailRows(), `relatorio_avancado_${filters.period}d`);
  };

  const handleExportExcel = async () => {
    await (await import('@/lib/exportExcel')).exportToExcel(
      [
        { name: 'Entregas', rows: buildDetailRows() },
        {
          name: 'Custo por grupo',
          rows: custoParaArquivo().byGroup.map((g) => ({
            Grupo: g.label,
            Entregas: g.count,
            'Custo total': g.total,
            'Custo médio': g.avg,
            '% do total': g.percentage,
          })),
        },
        {
          name: 'Geografia',
          rows: geografiaParaArquivo().map((g) => ({
            Região: g.region,
            Entregas: g.count,
            'Custo total': g.totalCost,
            'Distância média (km)': g.avgDistanceKm,
            'Atraso médio (min)': g.avgDelay,
            'Pontualidade (%)': g.onTimeRate,
          })),
        },
      ],
      `relatorio_avancado_${filters.period}d`,
    );
  };

  const handleExportJSON = () => {
    exportToJSON(
      { filtros: filtrosParaArquivo(), custo: custoParaArquivo(), performance, geografia: geografiaParaArquivo(), diario: daily },
      `relatorio_avancado_${filters.period}d`,
    );
  };

  const handleExportPDF = () => {
    exportToPDFText(
      {
        title: `Relatório Avançado de Entregas — Últimos ${filters.period} dias`,
        sections: [
          {
            title: 'Custo',
            content: `Custo total: ${fmtCurrency(cost.totalCost, cost.currency)}\nCusto médio/entrega: ${fmtCurrency(cost.avgCost, cost.currency)}\nCusto por km: ${fmtCurrency(cost.costPerKm, cost.currency)}\n\nPor departamento/centro de custo:\n${custoParaArquivo().byGroup.map((g) => `• ${g.label}: ${fmtCurrency(g.total, cost.currency)} (${g.count} entregas, ${g.percentage}%)`).join('\n')}`,
          },
          {
            title: 'Performance',
            content:
              `Total: ${performance.total} | Concluídas: ${performance.completed} | Canceladas: ${performance.cancelled}\n` +
              `Taxa de conclusão: ${performance.completionRate}%\n` +
              `Taxa de cancelamento: ${performance.cancellationRate}%\n` +
              `Duração média: ${performance.avgDuration} min\n` +
              `Atraso médio: ${performance.avgDelay} min\n` +
              `Pontualidade: ${performance.onTimeRate}%\n` +
              `Conformidade POD: ${performance.podComplianceRate}%`,
          },
          {
            title: 'Geografia (Top regiões)',
            content: geografiaParaArquivo().map((g) => `• ${g.region}: ${g.count} entregas, ${fmtCurrency(g.totalCost, cost.currency)}, ${g.avgDistanceKm} km méd., atraso ${g.avgDelay} min, pontualidade ${g.onTimeRate}%`).join('\n'),
          },
        ],
      },
      `relatorio_avancado_${filters.period}d`,
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-4rem)]">
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center gap-4">
          <Loader2 aria-hidden="true" className="w-12 h-12 animate-spin text-primary" />
          <p className="text-muted-foreground animate-pulse">Carregando relatórios avançados...</p>
        </motion.div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-4rem)] p-6">
        <DataErrorBanner
          message="Não foi possível carregar os relatórios avançados."
          details={error.message}
          onRetry={() => void fetchData()}
          retrying={refreshing}
        />
      </div>
    );
  }

  const statusPie = performance.total
    ? [
        { name: 'Concluídas', value: performance.completed },
        { name: 'Canceladas', value: performance.cancelled },
        { name: 'Outras', value: Math.max(performance.total - performance.completed - performance.cancelled, 0) },
      ].filter((s) => s.value > 0)
    : [];

  return (
    <motion.div className="p-6 space-y-6" initial="hidden" animate="visible" variants={containerVariants}>
      <ReportsHeader
        refreshing={refreshing}
        onRefresh={() => void fetchData()}
        onExportCSV={handleExportCSV}
        onExportExcel={handleExportExcel}
        onExportJSON={handleExportJSON}
        onExportPDF={handleExportPDF}
      />

      <ReportsFilters
        filters={filters}
        setFilter={setFilter}
        filterOptions={filterOptions}
        activeFilterCount={activeFilterCount}
        resetFilters={resetFilters}
        presets={presets}
        deletePreset={deletePreset}
        applyPreset={setFilters}
        presetName={presetName}
        setPresetName={setPresetName}
        onSavePreset={handleSavePreset}
      />

      {/* KPIs globais */}
      <motion.div variants={containerVariants} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          icon={PackageCheck}
          label="Entregas (filtradas)"
          value={String(performance.total)}
          hint={linhasTruncadas
            ? `${performance.completed} concluídas · amostra limitada a ${MAX_PAGES} páginas`
            : `${performance.completed} concluídas`}
        />
        <KpiCard icon={DollarSign} label="Custo total" value={fmtCurrency(cost.totalCost, cost.currency)} hint={`${fmtCurrency(cost.avgCost, cost.currency)} / entrega`} />
        <KpiCard icon={Gauge} label="Pontualidade" value={`${performance.onTimeRate}%`} hint={`Atraso médio ${performance.avgDelay} min`} />
        <KpiCard icon={MapPin} label="Regiões atendidas" value={String(geography.length)} hint={`Custo/km ${fmtCurrency(cost.costPerKm, cost.currency)}`} />
      </motion.div>

      <ReportsComparisonCard comparison={comparison} currency={cost.currency} period={filters.period} />

      {/* Tabs */}
      <motion.div variants={itemVariants}>
        <Tabs value={aba} onValueChange={setAba} className="space-y-6">
          <TabsList className="backdrop-blur-xl bg-card/50 border border-border/50 p-1">
            <TabsTrigger value="cost" className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"><DollarSign aria-hidden="true" className="w-4 h-4" /> Custo</TabsTrigger>
            <TabsTrigger value="performance" className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"><Gauge aria-hidden="true" className="w-4 h-4" /> Performance</TabsTrigger>
            <TabsTrigger value="geography" className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"><MapPin aria-hidden="true" className="w-4 h-4" /> Geografia</TabsTrigger>
          </TabsList>

          <TabsContent value="cost" className="space-y-6">
            <ReportsCostTab cost={cost} daily={daily} />
          </TabsContent>

          <TabsContent value="performance" className="space-y-6">
            <ReportsPerformanceTab
              performance={performance}
              daily={daily}
              statusPie={statusPie}
              comparison={comparison}
              compareMetric={compareMetric}
              setCompareMetric={setCompareMetric}
              compareDelta={compareDelta}
              dailyComparison={dailyComparison}
            />
          </TabsContent>

          <TabsContent value="geography" className="space-y-6">
            <ReportsGeographyTab
              geoResolution={geoResolution}
              geoPoints={geoPoints}
              heatMetric={heatMetric}
              setHeatMetric={setHeatMetric}
              geography={geography}
              currency={cost.currency}
            />
          </TabsContent>
        </Tabs>
      </motion.div>
    </motion.div>
  );
}
