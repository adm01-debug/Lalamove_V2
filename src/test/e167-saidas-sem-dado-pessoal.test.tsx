/**
 * E167 — "nada baixa nem copia lista com dados de pessoas".
 *
 * Toda saida de arquivo, impressao e copia do site e das funcoes esta no
 * inventario abaixo. Os arquivos que recebem texto de gente sao exercitados
 * pela tela, com dado ficticio, e o conteudo gerado e lido.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// --- dados ficticios: nada disto pode aparecer em arquivo ou copia ---------
const P = vi.hoisted(() => ({
  nome: 'Fulano Beltrano',
  fone: '11987654321',
  doc: '123.456.789-09',
  endereco: 'Rua Ficticia 100 apto 2 Bairro Inventado',
  livre: 'entregar para Ciclana',
}));
const PROIBIDOS = [...Object.values(P), 'Fulano', 'Ciclana', 'Ficticia'];

const saidas: string[] = [];
const estado = vi.hoisted(() => ({
  filtros: {} as Record<string, string>,
  linhas: [] as Record<string, unknown>[],
  explorer: null as unknown,
}));

/** Nenhum dado ficticio no que saiu; `deveTer` garante que algo de fato saiu. */
function conferir(quantas: number, ...deveTer: string[]) {
  expect(saidas).toHaveLength(quantas);
  const tudo = saidas.join('\n');
  for (const proibido of PROIBIDOS) expect(tudo).not.toContain(proibido);
  for (const esperado of deveTer) expect(tudo).toContain(esperado);
}

vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), info: vi.fn() }) }));

vi.mock('@e965/xlsx/xlsx.mjs', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  writeFile: (wb: unknown) => { saidas.push(JSON.stringify(wb)); },
}));
vi.mock('jspdf', () => ({
  default: class {
    setFontSize() {}
    text(t: string) { this.textos.push(t); }
    textos: string[] = [];
    save() { saidas.push(this.textos.join('\n')); }
  },
}));
vi.mock('jspdf-autotable', () => ({
  default: (doc: { textos: string[] }, opts: unknown) => { doc.textos.push(JSON.stringify(opts)); },
}));

vi.mock('@/integrations/supabase/client', () => {
  const builder = () => {
    const b: Record<string, unknown> = {};
    for (const m of ['select', 'order', 'limit', 'gte', 'lte', 'eq', 'lt', 'or', 'in', 'range']) b[m] = () => b;
    b.then = (ok: (v: unknown) => unknown, falha?: (e: unknown) => unknown) =>
      Promise.resolve({ data: estado.linhas, error: null, count: estado.linhas.length }).then(ok, falha);
    return b;
  };
  return { supabase: { from: builder, auth: { getSession: async () => ({ data: { session: null } }) } } };
});

// --- relatorio avancado: filtros de verdade sobre linhas ficticias ---------
vi.mock('@/hooks/useAdvancedReports', async () => {
  const tipos = await vi.importActual<typeof import('@/hooks/advancedReports/tipos')>('@/hooks/advancedReports/tipos');
  const r = await vi.importActual<typeof import('@/hooks/advancedReports/resumos')>('@/hooks/advancedReports/resumos');
  const base = {
    status: 'COMPLETED', vehicle_type: 'VAN', total_cost: 50, currency: 'BRL', is_urgent: false,
    distance_meters: 1000, delay_minutes: 0, duration_minutes: 10, pod_received: true, requires_pod: true,
    pickup_address: P.endereco, customer_name: P.nome, driver: { name: P.nome },
    created_at: new Date().toISOString(),
  };
  const rows = [
    { ...base, id: 'a', internal_order_id: 'INT-00001', lalamove_id: 'LM-1', department: P.nome, cost_center: P.fone,
      delivery_address: P.endereco, delivery_latitude: null, delivery_longitude: null },
    { ...base, id: 'b', internal_order_id: P.livre, lalamove_id: 'LM-2', department: 'CC-7', cost_center: P.doc,
      delivery_address: `${P.endereco}, ${P.livre}`, delivery_latitude: -23.5, delivery_longitude: -46.6 },
  ];
  // O geocoder pode devolver o endereco formatado inteiro quando nao ha bairro nem cidade.
  const regioes = { '-23.500,-46.600': `${P.endereco}, 100, São Paulo` };
  return {
    DEFAULT_FILTERS: tipos.DEFAULT_FILTERS,
    useAdvancedReports: (filtros: typeof tipos.DEFAULT_FILTERS) => {
      const filtradas = rows.filter(r.buildPredicate(filtros));
      return {
        loading: false, refreshing: false, error: null, fetchData: vi.fn(),
        filterOptions: r.buildFilterOptions(rows), filteredRows: filtradas,
        cost: r.buildCostSummary(filtradas), performance: r.buildPerformanceSummary(filtradas),
        geography: r.buildGeography(filtradas, regioes), daily: r.buildDaily(filtradas, filtros.period),
        dailyComparison: [], comparison: r.buildComparison(filtradas, []), geoResolution: {}, geoPoints: [],
      };
    },
  };
});
vi.mock('@/hooks/advancedReports/usePerformanceAgregada', () => ({ usePerformanceAgregada: () => ({ performance: null }) }));
vi.mock('@/hooks/useReportPresets', () => ({ useReportPresets: () => ({ presets: [], savePreset: vi.fn(), deletePreset: vi.fn() }) }));
vi.mock('@/pages/advancedReports/ReportsHeader', () => ({
  ReportsHeader: (p: Record<string, () => void>) => (
    <>{['CSV', 'Excel', 'JSON', 'PDF'].map((f) => <button key={f} onClick={p[`onExport${f}`]}>{`avancado ${f}`}</button>)}</>
  ),
}));
vi.mock('@/pages/advancedReports/ReportsFilters', () => ({
  ReportsFilters: (p: { setFilter: (k: string, v: string) => void }) => (
    <button onClick={() => Object.entries(estado.filtros).forEach(([k, v]) => p.setFilter(k, v))}>filtrar</button>
  ),
}));
vi.mock('@/pages/advancedReports/ReportsComparisonCard', () => ({ ReportsComparisonCard: () => null }));
vi.mock('@/pages/advancedReports/ReportsCostTab', () => ({ ReportsCostTab: () => null }));
vi.mock('@/pages/advancedReports/ReportsPerformanceTab', () => ({ ReportsPerformanceTab: () => null }));
vi.mock('@/pages/advancedReports/ReportsGeographyTab', () => ({ ReportsGeographyTab: () => null }));

// --- demais telas -----------------------------------------------------------
vi.mock('@/hooks/useWebhookSecurityMetrics', () => ({ useWebhookSecurityMetrics: () => ({ data: undefined, isLoading: false }) }));
vi.mock('@/hooks/useLalamoveUapi', () => ({
  UapiError: class extends Error {},
  useUapiWalletStatement: () => ({
    data: { items: [{ flow_id: 'f1', amount_fen: -2500, balance_fen: 100, create_time: 1_769_000_000, remark: `${P.nome} ${P.endereco}` }] },
    isLoading: false, isError: false, isFetching: false, refetch: vi.fn(),
  }),
}));
vi.mock('@/hooks/useLalamove', () => ({
  useLalamoveActionMutation: () => ({ mutateAsync: async () => estado.explorer, isPending: false }),
  useV3KeysStatus: () => ({ data: { ok: true, configured: true } }),
}));
const telaVazia = () => null;
vi.mock('@/pages/reports/ReportStatsCards', () => ({ ReportStatsCards: telaVazia }));
vi.mock('@/pages/reports/ReportOverviewTab', () => ({ ReportOverviewTab: telaVazia }));
vi.mock('@/pages/reports/ReportDriversTab', () => ({ ReportDriversTab: telaVazia }));
vi.mock('@/pages/reports/ReportDistributionTab', () => ({ ReportDistributionTab: telaVazia }));
vi.mock('@/pages/reports/useReportData', () => ({
  useReportData: () => ({
    loading: false, refreshing: false, erro: null, fetchReportData: vi.fn(),
    stats: { totalDeliveries: 3, completedDeliveries: 2, cancelledDeliveries: 1, avgDeliveryTime: 10, onTimeRate: 90, totalDrivers: 1, activeDrivers: 1 },
    dailyStats: [{ date: '01/01', deliveries: 3, completed: 2, cancelled: 1, avgTime: 10 }],
    driverPerformance: [{ id: 'd-1', name: P.nome, completedDeliveries: 2, avgTime: 10, rating: 5, onTimeRate: 90, incidents: 0 }],
    vehicleDistribution: [{ type: 'Van', count: 3, percentage: 100 }],
    statusDistribution: [{ status: 'COMPLETED', count: 2 }],
  }),
}));
vi.mock('@/hooks/useAnalyticsData', () => ({
  useAnalyticsData: () => ({
    isLoading: false, isError: false, isRefetching: false, refetch: vi.fn(),
    data: {
      totals: { pedidos: 3, entregas: 2, aprovacoes: 1, alertas: 0 },
      chartData: [{ date: '01/01', pedidos: 3, entregas: 2, aprovacoes: 1, alertas: 0 }],
      performanceData: [{ metric: 'Taxa de sucesso', value: '66%', change: 0, trend: 'up' }],
      driverRanking: [{ name: P.nome, entregas: 2, rating: 5, taxa: 90 }],
    },
  }),
}));
vi.mock('@/hooks/usePermissions', () => ({ usePermissions: () => ({ isAdmin: () => true }) }));
vi.mock('@/hooks/useGeoAdmin', async (original) => {
  const vazio = () => ({ data: [], isLoading: false, mutate: vi.fn(), isPending: false });
  const nomes = Object.keys(await original<Record<string, unknown>>()).filter((n) => n.startsWith('use'));
  return {
    ...Object.fromEntries(nomes.map((n) => [n, vazio])),
    useGeoUsageMonth: () => ({
      data: [{ function: 'geocode', provider: 'mapbox', sku: 's', count: 4, est_cost_usd: 1, user_name: P.nome, address: P.endereco }],
      isLoading: false,
    }),
  };
});

const emTela = (no: ReactNode, rota = '/') => render(<MemoryRouter initialEntries={[rota]}>{no}</MemoryRouter>);
const clicar = async (nome: string | RegExp) => {
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: nome })); });
};

beforeEach(() => {
  saidas.length = 0;
  estado.linhas = [];
  estado.filtros = {};
  vi.stubGlobal('Blob', class { constructor(partes: unknown[]) { saidas.push(partes.join('')); } });
  URL.createObjectURL = () => 'blob:teste';
  URL.revokeObjectURL = () => {};
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  vi.spyOn(window, 'open').mockImplementation(
    () => ({ document: { write: (h: string) => saidas.push(h), close() {} }, print() {} }) as unknown as Window,
  );
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: async (t: string) => { saidas.push(t); } }, configurable: true,
  });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('E167 — relatorio avancado', () => {
  it('CSV, Excel, JSON e PDF saem sem nome, telefone, documento, endereco nem texto digitado', async () => {
    const { default: Pagina } = await import('@/pages/AdvancedReportsPage');
    estado.filtros = { driver: P.nome, search: 'rua ficticia' };
    emTela(<Pagina />);
    await clicar('filtrar');
    for (const f of ['CSV', 'Excel', 'JSON', 'PDF']) await clicar(`avancado ${f}`);
    await waitFor(() => expect(saidas).toHaveLength(4));
    conferir(4, 'INT-00001', 'LM-2', 'CC-7', '"comBusca": true', '"comFiltroDeMotorista": true', 'Região não identificada');
  });

  it('regiao tirada do endereco sai no arquivo so como estado', async () => {
    const { ufDoEndereco } = await import('@/lib/saidaSegura');
    expect(ufDoEndereco(P.endereco)).toBeNull();
    expect(ufDoEndereco(P.livre)).toBeNull();
    expect(ufDoEndereco('Rua X, 100, Campinas - SP, 13000-000, Brasil')).toBe('SP');
  });
});

describe('E167 — demais arquivos e copias', () => {
  it('relatorios: CSV, JSON e PDF', async () => {
    const { ReportsPage: Pagina } = await import('@/pages/ReportsPage');
    emTela(<Pagina />);
    for (const b of [/^CSV$/, /^JSON$/, /^PDF$/]) await clicar(b);
    conferir(3, 'd-1');
  });

  it('analytics: CSV, Excel, JSON e PDF', async () => {
    const { default: Pagina } = await import('@/pages/AnalyticsDashboardPage');
    emTela(<Pagina />);
    for (const f of ['CSV', 'EXCEL', 'JSON', 'PDF']) await clicar(`Exportar como ${f}`);
    await waitFor(() => expect(saidas).toHaveLength(4));
    conferir(4, 'Taxa de sucesso');
  });

  it('SLO: o que o arquivo leva (indicadores e serie) nao carrega texto dos registros de erro', async () => {
    const { useSLOMetrics } = await import('@/hooks/useSLOMetrics');
    const agora = new Date().toISOString();
    estado.linhas = [{ created_at: agora, received_at: agora, duration_ms: 10, severity: 'error', processed: false,
      error_message: `${P.nome} ${P.fone}`, message: P.livre, operation: 'select' }];
    const cliente = new QueryClient();
    const { result } = renderHook(() => useSLOMetrics('24h'), {
      wrapper: ({ children }) => createElement(QueryClientProvider, { client: cliente }, children),
    });
    await waitFor(() => expect(result.current.data).toBeTruthy());
    saidas.push(JSON.stringify(result.current.data));
    conferir(1, 'timeline');
  });

  it('uso do mapa: CSV', async () => {
    const { useMapsSettingsController } = await import('@/pages/mapsSettings/useMapsSettingsController');
    const { result } = renderHook(() => useMapsSettingsController());
    act(() => result.current.exportUsageCsv());
    conferir(1, 'geocode');
  });

  it('telemetria: CSV e PDF dizem que houve erro, sem a mensagem', async () => {
    const { default: Pagina } = await import('@/pages/AdminTelemetriaPage');
    estado.linhas = [{ id: 't1', created_at: new Date().toISOString(), operation: 'select', table_name: 'drivers',
      rpc_name: null, duration_ms: 5, severity: 'error', record_count: 1, error_message: `Key (phone)=(${P.fone}) ${P.nome}` }];
    const cliente = new QueryClient();
    emTela(<QueryClientProvider client={cliente}><Pagina /></QueryClientProvider>);
    await waitFor(() => expect(screen.getByRole('button', { name: /^CSV$/ })).not.toBeDisabled());
    await clicar(/^CSV$/);
    await clicar(/^PDF$/);
    await waitFor(() => expect(saidas).toHaveLength(2));
    conferir(2, 'drivers', 'Sim');
  });

  it('seguranca do webhook: CSV sem a mensagem', async () => {
    const { WebhookSecurityPanel } = await import('@/components/webhooks/WebhookSecurityPanel');
    estado.linhas = [{ id: 'w1', event_type: 'SIGNATURE_INVALID', received_at: new Date().toISOString(), error_message: P.nome }];
    emTela(<WebhookSecurityPanel />);
    await clicar('Exportar rejeições em CSV');
    await waitFor(() => expect(saidas).toHaveLength(1));
    conferir(1, 'SIGNATURE_INVALID');
  });

  it('extrato da carteira: CSV e Excel sem a observacao', async () => {
    const { UapiStatementPanel } = await import('@/components/lalamove/UapiStatementPanel');
    emTela(<UapiStatementPanel />);
    await clicar('CSV contábil');
    await clicar('Excel');
    await waitFor(() => expect(saidas).toHaveLength(2));
    conferir(2, 'f1', 'Movimentação Lalamove');
  });

  it('copiar resposta da API: so identificacao, situacao e valor', async () => {
    const { LalamoveV3Explorer } = await import('@/pages/lalamove/LalamoveV3Explorer');
    estado.explorer = {
      data: {
        orderId: '3000', status: 'ON_GOING', priceBreakdown: { total: '25.50', currency: 'BRL' },
        value: P.fone, remarks: P.livre, id: P.nome,
        driver: { driverId: '77', name: P.nome, phone: `+55${P.fone}`, documento: P.doc, plateNumber: 'ABC1D23' },
        stops: [{ address: P.endereco, coordinates: { lat: '-23.5', lng: '-46.6' }, POD: { remarks: P.livre } }],
        metadata: { [P.nome]: P.doc },
      },
    };
    emTela(<LalamoveV3Explorer />);
    await clicar(/executar cities/i);
    await clicar('Copiar JSON da resposta');
    conferir(1, '"orderId": "3000"', '"total": "25.50"', '"status": "ON_GOING"');
    expect(saidas[0]).not.toMatch(/ABC1D23|-23\.5/);
  });

  it('copiar links de rastreio: codigo digitado fora do padrao nao vai junto', async () => {
    const { BatchActionsToolbar } = await import('@/components/dashboard/BatchActionsToolbar');
    const pedidos = [
      { id: '1', internalOrderId: P.livre, lalamoveId: 'LM-9', shareLink: 'https://share.example/a', status: 'ON_GOING', customerName: P.nome },
      { id: '2', internalOrderId: 'INT-00002', lalamoveId: 'LM-8', shareLink: 'https://share.example/b', status: 'ON_GOING', customerName: P.nome },
    ];
    const cliente = new QueryClient();
    emTela(
      <QueryClientProvider client={cliente}>
        <BatchActionsToolbar selectedOrders={pedidos as never} onClear={vi.fn()} />
      </QueryClientProvider>,
    );
    await clicar(/Links/);
    conferir(1, 'LM-9: https://share.example/a', 'INT-00002: https://share.example/b');
  });

  it('copiar erro: sem a mensagem e sem a busca da URL', async () => {
    const { ErrorBoundary } = await import('@/components/ErrorBoundary');
    window.history.pushState({}, '', `/orders?q=${encodeURIComponent(P.nome)}&page=2`);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const Quebra = (): never => { throw new Error(`falha ao salvar ${P.nome}\n${P.endereco}`); };
    render(<ErrorBoundary><Quebra /></ErrorBoundary>);
    await clicar(/copiar erro/i);
    window.history.pushState({}, '', '/');
    expect(saidas[0]).not.toContain(encodeURIComponent(P.nome));
    conferir(1, '/orders?page=2', 'Error: Error');
  });

  it('copiar/compartilhar link da tela: busca digitada e parametros livres caem', async () => {
    const { linkSemTextoDigitado } = await import('@/lib/saidaSegura');
    expect(linkSemTextoDigitado(`https://x.test/orders?q=Fulano&item=${P.fone}&aba=drivers&page=2#Ciclana`)).toBe(
      'https://x.test/orders?aba=drivers&page=2',
    );
    const trilha = readFileSync('src/components/ui/smart-breadcrumbs.tsx', 'utf8');
    expect(trilha.match(/window\.location\.href/g)).toHaveLength(2);
    expect(trilha.match(/linkSemTextoDigitado\(window\.location\.href\)/g)).toHaveLength(2);
  });
});

// --- inventario -------------------------------------------------------------
const SAIDA =
  /new Blob\(|createObjectURL\(|\.download\s*=|<a [^>]*\sdownload[=\s>]|writeFile\(|new jsPDF|\.print\(\)|document\.write\(|navigator\.share\(|Content-Disposition|exportTo(CSV|JSON|PDFText|Excel)\(|downloadFile\(/g;
const COPIA = /clipboard\s*\??\.\s*write(?:Text)?\(\s*([^;]*?)\s*\)\s*(?:;|\.then)/g;

function fontes(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const caminho = join(dir, e.name);
    if (e.isDirectory()) return ['__tests__', 'test', 'node_modules'].includes(e.name) ? [] : fontes(caminho);
    return /\.(ts|tsx|mjs)$/.test(e.name) && !/\.(test|spec)\./.test(e.name) ? [caminho] : [];
  });
}

describe('E167 — inventario de saidas do site e das funcoes', () => {
  const arquivos = ['src', 'supabase/functions'].flatMap(fontes).map((f) => ({ f: relative('.', f), s: readFileSync(f, 'utf8') }));

  it('so existe saida de arquivo e impressao nos pontos conferidos', () => {
    const achados = Object.fromEntries(
      arquivos.map(({ f, s }) => [f, s.match(SAIDA)?.length ?? 0] as const).filter(([, n]) => n > 0),
    );
    // Arquivo novo ou chamada nova quebra aqui: confira os campos e teste antes de somar.
    expect(achados).toMatchInlineSnapshot(`
      {
        "src/components/lalamove/UapiStatementPanel.tsx": 2,
        "src/components/ui/smart-breadcrumbs.tsx": 1,
        "src/components/webhooks/WebhookSecurityPanel.tsx": 1,
        "src/lib/exportExcel.ts": 2,
        "src/lib/exportUtils.ts": 12,
        "src/pages/AdminTelemetriaPage.tsx": 4,
        "src/pages/AdvancedReportsPage.tsx": 4,
        "src/pages/AnalyticsDashboardPage.tsx": 4,
        "src/pages/ReportsPage.tsx": 3,
        "src/pages/SLODashboardPage.tsx": 3,
        "src/pages/map-tools/StaticImageTab.tsx": 1,
        "src/pages/mapsSettings/useMapsSettingsController.ts": 3,
      }
    `);
  });

  it('so existe copia nos pontos conferidos, cada um com este conteudo', () => {
    const achados = arquivos.flatMap(({ f, s }) => [...s.matchAll(COPIA)].map((m) => `${f}: ${m[1]}`)).sort();
    expect(achados).toMatchInlineSnapshot(`
      [
        "src/components/ErrorBoundary.tsx: errorReport",
        "src/components/auth/MFAEnroll.tsx: secret",
        "src/components/dashboard/BatchActionsToolbar.tsx: trackingLinks",
        "src/components/orders/orderDetail/DeliveryCodesSection.tsx: c.code",
        "src/components/orders/orderDetail/OrderDetailHeader.tsx: order.shareLink!",
        "src/components/ui/smart-breadcrumbs.tsx: linkSemTextoDigitado(window.location.href)",
        "src/components/ui/timeline-item.tsx: event.relatedId",
        "src/components/webhooks/WebhookConfigPanel.tsx: alvo",
        "src/pages/lalamove/LalamoveV3Explorer.tsx: JSON.stringify(jsonSemDadoDePessoa(resultado), null, 2)",
        "src/pages/map-tools/IsochroneTab.tsx: JSON.stringify(f.geometry)",
        "src/pages/map-tools/MapMatchingTab.tsx: JSON.stringify(result.matchings[0].geometry)",
        "src/pages/map-tools/StaticImageTab.tsx: result.image",
        "src/pages/map-tools/TilequeryTab.tsx: JSON.stringify(result, null, 2)",
      ]
    `);
  });
});
