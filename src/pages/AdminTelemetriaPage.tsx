import { logger } from '@/utils/logger';
import { useState } from "react";
import { format } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  Activity, AlertTriangle, Clock, Database, RefreshCw,
  Zap, Trash2, Download, FileText, CalendarIcon,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { TelemetryCharts } from "@/components/admin/telemetry/TelemetryCharts";
import { ContractVersionUsagePanel } from "@/components/admin/telemetry/ContractVersionUsagePanel";
import { toast } from "sonner";
import { DayPicker } from "react-day-picker";
import { cn } from "@/lib/utils";

interface TelemetryRow {
  id: string;
  operation: string;
  table_name: string | null;
  rpc_name: string | null;
  duration_ms: number;
  record_count: number | null;
  query_limit: number | null;
  query_offset: number | null;
  count_mode: string | null;
  severity: string;
  error_message: string | null;
  user_id: string | null;
  created_at: string;
}

type SeverityFilter = "all" | "slow" | "very_slow" | "error";
type TimeFilter = "1h" | "6h" | "24h" | "7d" | "custom";

export default function AdminTelemetriaPage() {
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>("all");
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("24h");
  const [customDateFrom, setCustomDateFrom] = useState<Date | undefined>();
  const [customDateTo, setCustomDateTo] = useState<Date | undefined>();
  const [cleanupOpen, setCleanupOpen] = useState(false);
  const [isCleaning, setIsCleaning] = useState(false);

  const getTimeThreshold = (): { from: string; to: string } => {
    const now = new Date();
    const to = now.toISOString();
    if (timeFilter === "custom" && customDateFrom) {
      const fromDate = new Date(customDateFrom);
      fromDate.setHours(0, 0, 0, 0);
      const toDate = customDateTo ? new Date(customDateTo) : new Date();
      toDate.setHours(23, 59, 59, 999);
      return { from: fromDate.toISOString(), to: toDate.toISOString() };
    }
    const msMap: Record<string, number> = {
      "1h": 60 * 60 * 1000,
      "6h": 6 * 60 * 60 * 1000,
      "24h": 24 * 60 * 60 * 1000,
      "7d": 7 * 24 * 60 * 60 * 1000,
    };
    return { from: new Date(now.getTime() - (msMap[timeFilter] || msMap["24h"])).toISOString(), to };
  };

  const { data: rows = [], isLoading, refetch, isRefetching, error } = useQuery<TelemetryRow[]>({
    queryKey: ["query-telemetry", severityFilter, timeFilter, customDateFrom?.toISOString(), customDateTo?.toISOString()],
    queryFn: async () => {
      const { from, to } = getTimeThreshold();
      const params = new URLSearchParams({
        select: '*',
        order: 'created_at.desc',
        limit: '500',
      });
      params.append('created_at', `gte.${from}`);
      params.append('created_at', `lte.${to}`);
      if (severityFilter !== "all") {
        params.append('severity', `eq.${severityFilter}`);
      }

      const url = `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/query_telemetry?${params}`;
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        throw new Error("Sessão não autenticada");
      }
      const res = await fetch(url, {
        headers: {
          'apikey': import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          'Authorization': `Bearer ${session.access_token}`,
        },
      });
      if (!res.ok) throw new Error(`Telemetry fetch failed: ${res.status}`);
      return (await res.json()) as TelemetryRow[];
    },
    refetchInterval: 30000,
    staleTime: 10000,
  });

  const handleCleanup = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) {
      toast.error("Sessão não autenticada");
      setCleanupOpen(false);
      return;
    }
    setIsCleaning(true);
    try {
      const threshold = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const url = `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/query_telemetry?created_at=lt.${threshold}`;
      const res = await fetch(url, {
        method: 'DELETE',
        headers: {
          'apikey': import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          'Authorization': `Bearer ${session.access_token}`,
        },
      });
      if (!res.ok) {
        toast.error("Erro ao limpar dados antigos");
      } else {
        toast.success("Dados com mais de 7 dias removidos");
        refetch();
      }
    } catch {
      toast.error("Erro ao limpar dados antigos");
    } finally {
      setIsCleaning(false);
      setCleanupOpen(false);
    }
  };

  // === Export CSV ===
  const handleExportCSV = () => {
    if (rows.length === 0) { toast.error("Nenhum dado para exportar"); return; }
    const headers = ["Data/Hora", "Operação", "Tabela/RPC", "Duração (ms)", "Severidade", "Registros", "Limit", "Offset", "Count Mode", "Erro"];
    const csvRows = rows.map(r => [
      new Date(r.created_at).toLocaleString("pt-BR"),
      r.operation,
      r.rpc_name || r.table_name || "-",
      r.duration_ms,
      r.severity,
      r.record_count ?? "-",
      r.query_limit ?? "-",
      r.query_offset ?? "-",
      r.count_mode ?? "-",
      (r.error_message || "").replace(/"/g, '""'),
    ]);
    const csvContent = [headers.join(";"), ...csvRows.map(r => r.map(v => `"${v}"`).join(";"))].join("\n");
    const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `telemetria_${format(new Date(), "yyyy-MM-dd")}_${timeFilter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`${rows.length} registros exportados como CSV`);
  };

  // === Export PDF ===
  const handleExportPDF = async () => {
    if (rows.length === 0) { toast.error("Nenhum dado para exportar"); return; }
    try {
      const { default: jsPDF } = await import("jspdf");
      const { default: autoTable } = await import("jspdf-autotable");
      const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

      const now = new Date();
      const periodLabels: Record<string, string> = {
        "1h": "Última hora", "6h": "Últimas 6h", "24h": "Últimas 24h",
        "7d": "Últimos 7 dias", "custom": "Personalizado",
      };

      doc.setFontSize(16);
      doc.text("Telemetria de Queries — BD Externo", 14, 15);
      doc.setFontSize(9);
      doc.text(`Exportado em ${now.toLocaleString("pt-BR")} · Período: ${periodLabels[timeFilter]} · ${rows.length} registros`, 14, 22);

      const headers = ["Data/Hora", "Operação", "Tabela/RPC", "Duração", "Severidade", "Records", "Limit", "Offset", "Count", "Erro"];
      const body = rows.map(r => [
        formatTime(r.created_at),
        r.operation,
        r.rpc_name || r.table_name || "-",
        formatDuration(r.duration_ms),
        r.severity === "very_slow" ? "Muito Lenta" : r.severity === "slow" ? "Lenta" : r.severity === "error" ? "Erro" : r.severity,
        r.record_count ?? "-",
        r.query_limit ?? "-",
        r.query_offset ?? "-",
        r.count_mode ?? "-",
        (r.error_message || "-").substring(0, 60),
      ]);

      autoTable(doc, {
        head: [headers],
        body,
        startY: 28,
        styles: { fontSize: 7, cellPadding: 1.5 },
        headStyles: { fillColor: [41, 37, 36], textColor: 255 },
        alternateRowStyles: { fillColor: [245, 245, 244] },
      });

      doc.save(`telemetria_${format(now, "yyyy-MM-dd")}_${timeFilter}.pdf`);
      toast.success("PDF exportado com sucesso");
    } catch (err) {
      toast.error("Erro ao gerar PDF");
      logger.error('Erro ao gerar PDF', err);
    }
  };

  // Stats
  const verySlow = rows.filter(r => r.severity === "very_slow").length;
  const slow = rows.filter(r => r.severity === "slow").length;
  const errors = rows.filter(r => r.severity === "error").length;
  const avgDuration = rows.length > 0 ? Math.round(rows.reduce((s, r) => s + r.duration_ms, 0) / rows.length) : 0;

  // Top offenders
  const tableStats = new Map<string, { count: number; totalMs: number; maxMs: number }>();
  for (const r of rows) {
    const key = r.rpc_name || r.table_name || "unknown";
    const prev = tableStats.get(key) || { count: 0, totalMs: 0, maxMs: 0 };
    tableStats.set(key, {
      count: prev.count + 1,
      totalMs: prev.totalMs + r.duration_ms,
      maxMs: Math.max(prev.maxMs, r.duration_ms),
    });
  }
  const topOffenders = [...tableStats.entries()]
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 8);

  const formatDuration = (ms: number) => {
    if (ms >= 1000) return `${(ms / 1000).toFixed(1)}s`;
    return `${ms}ms`;
  };

  const formatTime = (iso: string) => {
    return new Date(iso).toLocaleString("pt-BR", {
      hour: "2-digit", minute: "2-digit", second: "2-digit",
      day: "2-digit", month: "2-digit",
    });
  };

  const getSeverityBadge = (severity: string) => {
    switch (severity) {
      case "very_slow":
        return <Badge variant="destructive" className="text-[10px]">🔴 Muito Lenta</Badge>;
      case "slow":
        return <Badge variant="outline" className="text-[10px] border-yellow-500/50 text-yellow-600 bg-yellow-500/10">🟡 Lenta</Badge>;
      case "error":
        return <Badge variant="destructive" className="text-[10px]">❌ Erro</Badge>;
      default:
        return <Badge variant="secondary" className="text-[10px]">{severity}</Badge>;
    }
  };

  return (
    <div className="space-y-6 p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Activity className="h-7 w-7 text-primary" />
          <div>
            <h2 className="text-2xl font-bold">Telemetria de Queries</h2>
            <p className="text-sm text-muted-foreground">Monitoramento de performance do banco externo</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={handleExportCSV} disabled={rows.length === 0}>
            <Download className="h-3.5 w-3.5 mr-1.5" />
            CSV
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportPDF} disabled={rows.length === 0}>
            <FileText className="h-3.5 w-3.5 mr-1.5" />
            PDF
          </Button>
          <Button variant="outline" size="sm" onClick={() => setCleanupOpen(true)} disabled={isCleaning}>
            <Trash2 className="h-3.5 w-3.5 mr-1.5" />
            Limpar +7d
          </Button>
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isRefetching}>
            <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${isRefetching ? "animate-spin" : ""}`} />
            Atualizar
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-destructive/10">
              <AlertTriangle className="h-5 w-5 text-destructive" />
            </div>
            <div>
              <p className="text-2xl font-bold">{verySlow}</p>
              <p className="text-[11px] text-muted-foreground">Muito Lentas (&gt;8s)</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-yellow-500/10">
              <Clock className="h-5 w-5 text-yellow-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{slow}</p>
              <p className="text-[11px] text-muted-foreground">Lentas (&gt;3s)</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-destructive/10">
              <Zap className="h-5 w-5 text-destructive" />
            </div>
            <div>
              <p className="text-2xl font-bold">{errors}</p>
              <p className="text-[11px] text-muted-foreground">Erros</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Database className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-bold">{formatDuration(avgDuration)}</p>
              <p className="text-[11px] text-muted-foreground">Média de duração</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Top Offenders */}
      {topOffenders.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Database className="h-4 w-4" />
              Tabelas Mais Problemáticas
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {topOffenders.map(([name, stats]) => (
                <div key={name} className="p-3 rounded-lg border border-border/50 bg-muted/30">
                  <p className="font-mono text-sm font-medium truncate" title={name}>{name}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs text-muted-foreground">{stats.count}× alertas</span>
                    <span className="text-xs text-destructive">max {formatDuration(stats.maxMs)}</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    média: {formatDuration(Math.round(stats.totalMs / stats.count))}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Deprecação de contratos — proporção de v1 */}
      <ContractVersionUsagePanel />

      {/* Charts */}

      <TelemetryCharts rows={rows} timeFilter={timeFilter} />

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <Select value={severityFilter} onValueChange={(v) => setSeverityFilter(v as SeverityFilter)}>
          <SelectTrigger aria-label="Severidade" className="w-44">
            <SelectValue placeholder="Severidade" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas</SelectItem>
            <SelectItem value="slow">🟡 Lentas</SelectItem>
            <SelectItem value="very_slow">🔴 Muito Lentas</SelectItem>
            <SelectItem value="error">❌ Erros</SelectItem>
          </SelectContent>
        </Select>
        <Select value={timeFilter} onValueChange={(v) => setTimeFilter(v as TimeFilter)}>
          <SelectTrigger aria-label="Período" className="w-36">
            <SelectValue placeholder="Período" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="1h">Última hora</SelectItem>
            <SelectItem value="6h">Últimas 6h</SelectItem>
            <SelectItem value="24h">Últimas 24h</SelectItem>
            <SelectItem value="7d">Últimos 7 dias</SelectItem>
            <SelectItem value="custom">📅 Personalizado</SelectItem>
          </SelectContent>
        </Select>

        {/* Custom date pickers */}
        {timeFilter === "custom" && (
          <>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className={cn("w-36 justify-start text-left font-normal", !customDateFrom && "text-muted-foreground")}>
                  <CalendarIcon className="h-3.5 w-3.5 mr-1.5" />
                  {customDateFrom ? format(customDateFrom, "dd/MM/yyyy") : "De"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <DayPicker
                  mode="single"
                  selected={customDateFrom}
                  onSelect={setCustomDateFrom}
                  disabled={(date) => date > new Date()}
                  className="p-3 pointer-events-auto"
                />
              </PopoverContent>
            </Popover>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className={cn("w-36 justify-start text-left font-normal", !customDateTo && "text-muted-foreground")}>
                  <CalendarIcon className="h-3.5 w-3.5 mr-1.5" />
                  {customDateTo ? format(customDateTo, "dd/MM/yyyy") : "Até"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <DayPicker
                  mode="single"
                  selected={customDateTo}
                  onSelect={setCustomDateTo}
                  disabled={(date) => date > new Date()}
                  className="p-3 pointer-events-auto"
                />
              </PopoverContent>
            </Popover>
          </>
        )}

        <span className="text-xs text-muted-foreground ml-auto">
          {rows.length} registros · auto-refresh 30s
        </span>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-3">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : error ? (
            <div className="text-center py-16">
              <AlertTriangle className="h-10 w-10 mx-auto mb-3 text-destructive" />
              <p className="font-medium text-foreground">Não foi possível carregar a telemetria</p>
              <p className="text-sm text-muted-foreground mt-1">{error.message}</p>
              <Button variant="outline" size="sm" className="mt-4" onClick={() => refetch()}>Tentar novamente</Button>
            </div>
          ) : rows.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <Activity className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p className="font-medium">Nenhuma query lenta registrada</p>
              <p className="text-sm mt-1">Isso é bom! O sistema está performando bem.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm tabela-responsiva">
                <thead>
                  <tr className="border-b bg-muted/30">
                    <th scope="col" className="text-left p-3 font-medium text-muted-foreground">Quando</th>
                    <th scope="col" className="text-left p-3 font-medium text-muted-foreground">Operação</th>
                    <th scope="col" className="text-left p-3 font-medium text-muted-foreground">Tabela/RPC</th>
                    <th scope="col" className="text-right p-3 font-medium text-muted-foreground">Duração</th>
                    <th scope="col" className="text-right p-3 font-medium text-muted-foreground">Records</th>
                    <th scope="col" className="text-right p-3 font-medium text-muted-foreground">Limit</th>
                    <th scope="col" className="text-right p-3 font-medium text-muted-foreground">Offset</th>
                    <th scope="col" className="text-left p-3 font-medium text-muted-foreground">Count</th>
                    <th scope="col" className="text-left p-3 font-medium text-muted-foreground">Severidade</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id} className="border-b border-border/30 hover:bg-muted/20 transition-colors">
                      <td data-label="Quando" className="p-3 text-xs text-muted-foreground whitespace-nowrap font-mono">
                        {formatTime(row.created_at)}
                      </td>
                      <td data-label="Operação" className="p-3">
                        <Badge variant="outline" className="text-[10px] font-mono">
                          {row.operation}
                        </Badge>
                      </td>
                      <td data-label="Tabela/RPC" className="p-3 font-mono text-xs font-medium">
                        {row.rpc_name || row.table_name || "-"}
                      </td>
                      <td data-label="Duração" className="p-3 text-right font-mono font-bold tabular-nums">
                        <span className={row.duration_ms >= 8000 ? "text-destructive" : row.duration_ms >= 3000 ? "text-yellow-600" : ""}>
                          {formatDuration(row.duration_ms)}
                        </span>
                      </td>
                      <td data-label="Records" className="p-3 text-right font-mono text-xs tabular-nums">
                        {row.record_count ?? "-"}
                      </td>
                      <td data-label="Limit" className="p-3 text-right font-mono text-xs tabular-nums text-muted-foreground">
                        {row.query_limit ?? "-"}
                      </td>
                      <td data-label="Offset" className="p-3 text-right font-mono text-xs tabular-nums text-muted-foreground">
                        {row.query_offset ?? "-"}
                      </td>
                      <td data-label="Count" className="p-3 text-xs text-muted-foreground">
                        {row.count_mode || "-"}
                      </td>
                      <td data-label="Severidade" className="p-3">
                        {getSeverityBadge(row.severity)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={cleanupOpen} onOpenChange={setCleanupOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Limpar telemetria antiga</AlertDialogTitle>
            <AlertDialogDescription>
              Isso apaga todos os registros de telemetria com mais de 7 dias. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isCleaning}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleCleanup}
              disabled={isCleaning}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isCleaning && <RefreshCw className="w-4 h-4 mr-2 animate-spin" />}
              Apagar +7d
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
