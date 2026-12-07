import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { usePermissions } from '@/hooks/usePermissions';
import {
  useGeoBudgets,
  useGeoBudgetStatus,
  useGeoDefaults,
  useUpdateGeoDefaults,
  useGeoPriceList,
  useGeoProviderHealth,
  useGeoProviderStatus,
  useGeoUsageMonth,
  useGeoLatency,
  useUpdateGeoBudget,
  useUpdateGeoSetting,
  useRotateMapboxToken,
  type GeoBudgetRow,
  type GeoDefaultsRow,
  type GeoFunction,
  type GeoHealthResult,
  type GeoProviderName,
  type GeoSettingProvider,
} from '@/hooks/useGeoAdmin';
import { FALLBACK_NONE, FUNCTION_LABEL, providerLabel } from './constantes';

/**
 * Estado e ações da tela de provedores de mapa.
 *
 * Extraído da página (etapa 169) para manter o componente de apresentação abaixo
 * de 500 linhas sem alterar comportamento: consultas, rascunhos de edição,
 * handlers de troca de provedor/teto e exportação de uso em CSV vivem aqui.
 */
export function useMapsSettingsController() {
  const { isAdmin } = usePermissions();
  /** Etapa 71: trocar provedor e salvar teto é só do administrador (RLS também exige admin). */
  const canWrite = isAdmin();
  const status = useGeoProviderStatus();
  const budgets = useGeoBudgets();
  const budgetStatus = useGeoBudgetStatus();
  const priceList = useGeoPriceList();
  const usage = useGeoUsageMonth();
  const latency = useGeoLatency(24);
  const updateSetting = useUpdateGeoSetting();
  const updateBudget = useUpdateGeoBudget();
  const health = useGeoProviderHealth();
  const defaults = useGeoDefaults();
  const updateDefaults = useUpdateGeoDefaults();
  const rotateToken = useRotateMapboxToken();

  /** Falha em qualquer consulta geo: painel de erro com retry evita tela vazia sem explicação. */
  const geoFailed =
    status.isError ||
    defaults.isError ||
    priceList.isError ||
    usage.isError ||
    latency.isError ||
    budgetStatus.isError ||
    budgets.isError;
  const geoError =
    status.error ??
    defaults.error ??
    priceList.error ??
    usage.error ??
    latency.error ??
    budgetStatus.error ??
    budgets.error;
  const retryGeo = () => {
    void status.refetch();
    void defaults.refetch();
    void priceList.refetch();
    void usage.refetch();
    void latency.refetch();
    void budgetStatus.refetch();
    void budgets.refetch();
  };
  const [defaultsEdits, setDefaultsEdits] = useState<Partial<GeoDefaultsRow>>({});
  const [healthResults, setHealthResults] = useState<Record<string, GeoHealthResult>>({});
  /** Etapa 71/paridade: o gateway informa quem está realmente implementado (Google ainda não). */
  const googleImplemented =
    status.data?.providers?.find((p) => p.provider === 'google')?.implemented ?? false;

  /** Etapa 80: linhas de latência já ordenadas pelo hook. */
  const latencyRows = latency.data ?? [];

  const settingsByFunction = useMemo(() => {
    const map = new Map<GeoFunction, { provider: string; fallback: string | null }>();
    for (const row of status.data?.settings ?? []) {
      map.set(row.function, { provider: row.provider, fallback: row.fallback_provider });
    }
    return map;
  }, [status.data]);

  const budgetStatusByProvider = useMemo(() => {
    const map = new Map<string, { spent: number; limit: number; blocked: boolean; warn: boolean }>();
    for (const row of budgetStatus.data ?? []) {
      map.set(row.provider, {
        spent: Number(row.spent_usd ?? 0),
        limit: Number(row.limit_usd ?? 0),
        blocked: !!row.blocked,
        warn: !!row.warn,
      });
    }
    return map;
  }, [budgetStatus.data]);

  /** Só as edições locais; os valores salvos vêm de `budgets.data` (evita efeito de sincronização). */
  const [budgetEdits, setBudgetEdits] = useState<Record<string, Partial<GeoBudgetRow>>>({});
  const draftBudgets = useMemo(() => {
    const map: Record<string, GeoBudgetRow> = {};
    for (const row of budgets.data ?? []) map[row.provider] = { ...row, ...budgetEdits[row.provider] };
    return map;
  }, [budgets.data, budgetEdits]);

  const patchBudget = (provider: string, patch: Partial<GeoBudgetRow>) =>
    setBudgetEdits((prev) => ({ ...prev, [provider]: { ...prev[provider], ...patch } }));

  const functions = Object.keys(FUNCTION_LABEL) as GeoFunction[];

  const handleChangeProvider = (fn: GeoFunction, value: string) => {
    const current = settingsByFunction.get(fn);
    updateSetting.mutate(
      {
        function: fn,
        provider: value as GeoSettingProvider,
        fallback_provider: value === 'off' ? null : ((current?.fallback as GeoSettingProvider | null) ?? null),
      },
      {
        onSuccess: () => toast.success(`${FUNCTION_LABEL[fn].label}: agora usa ${providerLabel(value)}`),
        onError: (err) => toast.error(`Falha ao trocar provedor: ${(err as Error).message}`),
      },
    );
  };

  /** Reserva e 'Nenhum' (vira NULL); desligar o principal tambem limpa a reserva. */
  const handleChangeFallback = (fn: GeoFunction, value: string) => {
    const current = settingsByFunction.get(fn);
    updateSetting.mutate(
      {
        function: fn,
        provider: (current?.provider ?? 'off') as GeoSettingProvider,
        fallback_provider: value === FALLBACK_NONE ? null : (value as GeoSettingProvider),
      },
      {
        onSuccess: () => toast.success(`${FUNCTION_LABEL[fn].label}: reserva ${value === FALLBACK_NONE ? 'removida' : providerLabel(value)}`),
        onError: (err) => toast.error(`Falha ao trocar reserva: ${(err as Error).message}`),
      },
    );
  };

  const handleSaveBudget = (provider: GeoProviderName) => {
    const draft = draftBudgets[provider];
    if (!draft) return;
    updateBudget.mutate(
      {
        provider,
        monthly_limit_usd: Number(draft.monthly_limit_usd),
        hard_stop: draft.hard_stop,
        alert_at_pct: Number(draft.alert_at_pct),
      },
      {
        onSuccess: () => toast.success(`Teto de ${providerLabel(provider)} atualizado`),
        onError: (err) => toast.error(`Falha ao salvar teto: ${(err as Error).message}`),
      },
    );
  };

  const handleSaveDefaults = () => {
    if (!defaults.data) return;
    const next = { ...defaults.data, ...defaultsEdits };
    const dirty = (['approach_radius_m', 'approach_eta_min', 'arrived_radius_m', 'off_route_threshold_m', 'quiet_hours_start', 'quiet_hours_end', 'quiet_hours_tz', 'notify_delivery_contact'] as const).filter(
      (k) => JSON.stringify(next[k]) !== JSON.stringify(defaults.data?.[k]),
    );
    if (dirty.length === 0) {
      toast.info('Nada mudou nos padrões globais.');
      return;
    }
    updateDefaults.mutate(
      Object.fromEntries(dirty.map((k) => [k, next[k]])) as Partial<GeoDefaultsRow>,
      {
        onSuccess: () => {
          toast.success('Padrões globais atualizados');
          setDefaultsEdits({});
        },
        onError: (err) => toast.error(`Falha ao salvar padrões: ${(err as Error).message}`),
      },
    );
  };

  const usageByProvider = useMemo(() => {    const map = new Map<string, number>();
    for (const row of usage.data ?? []) {
      map.set(row.provider, (map.get(row.provider) ?? 0) + Number(row.count ?? 0));
    }
    return map;
  }, [usage.data]);

  const runHealth = (provider: GeoProviderName) => {
    health.mutate(provider, {
      onSuccess: (result) => {
        setHealthResults((prev) => ({ ...prev, [provider]: result }));
        if (result.status === 'ok') toast.success(`${providerLabel(provider)} respondeu em ${result.latency} ms`);
        else toast.error(`${providerLabel(provider)}: ${result.message}`);
      },
      onError: (err) => toast.error(`Falha no teste: ${(err as Error).message}`),
    });
  };

  /**
   * Etapa 68: uso por função com as séries dos dois provedores, a franquia
   * gratuita do SKU principal e o custo estimado do mês.
   */
  const usageByFunction = useMemo(() => {
    const quotaBySku = new Map<string, number>();
    for (const row of priceList.data ?? []) {
      if (row.free_quota_month) quotaBySku.set(`${row.provider}|${row.sku}`, row.free_quota_month);
    }
    const rows = new Map<
      string,
      { function: string; label: string; mapbox: number; google: number; quota: number; cost: number }
    >();
    for (const row of usage.data ?? []) {
      const key = row.function;
      if (!rows.has(key)) {
        rows.set(key, {
          function: key,
          label: FUNCTION_LABEL[key as GeoFunction]?.label ?? key,
          mapbox: 0,
          google: 0,
          quota: 0,
          cost: 0,
        });
      }
      const entry = rows.get(key)!;
      if (row.provider === 'mapbox') entry.mapbox += Number(row.count ?? 0);
      if (row.provider === 'google') entry.google += Number(row.count ?? 0);
      entry.quota = Math.max(entry.quota, quotaBySku.get(`${row.provider}|${row.sku}`) ?? 0);
      entry.cost += Number(row.est_cost_usd ?? 0);
    }
    return [...rows.values()].sort((a, b) => b.mapbox + b.google - (a.mapbox + a.google));
  }, [usage.data, priceList.data]);

  const exportUsageCsv = () => {
    const header = ['funcao', 'rotulo', 'mapbox_chamadas', 'google_chamadas', 'franquia_gratis', 'custo_estimado_usd'];
    const lines = usageByFunction.map((row) =>
      [row.function, row.label, row.mapbox, row.google, row.quota, row.cost.toFixed(4)].join(';'),
    );
    const csv = [header.join(';'), ...lines].join('\n');
    const blob = new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `geo-uso-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };


  return {
    isAdmin,
    canWrite,
    status,
    budgets,
    budgetStatus,
    priceList,
    usage,
    latency,
    updateSetting,
    updateBudget,
    health,
    defaults,
    updateDefaults,
    rotateToken,
    geoFailed,
    geoError,
    retryGeo,
    defaultsEdits,
    setDefaultsEdits,
    healthResults,
    setHealthResults,
    googleImplemented,
    latencyRows,
    settingsByFunction,
    budgetStatusByProvider,
    budgetEdits,
    setBudgetEdits,
    draftBudgets,
    patchBudget,
    functions,
    handleChangeProvider,
    handleChangeFallback,
    handleSaveBudget,
    handleSaveDefaults,
    usageByProvider,
    runHealth,
    usageByFunction,
    exportUsageCsv,
  };
}
