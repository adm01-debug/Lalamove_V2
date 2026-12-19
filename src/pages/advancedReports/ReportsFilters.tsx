import { motion } from 'framer-motion';
import { Bookmark, Calendar, Filter, Save, Trash2, User, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import type { AdvancedReportFilters, FilterOptions } from '@/hooks/useAdvancedReports';
import type { ReportPreset } from '@/hooks/useReportPresets';
import { itemVariants, STATUS_LABELS, VEHICLE_LABELS } from './constantes';

interface ReportsFiltersProps {
  filters: AdvancedReportFilters;
  setFilter: <K extends keyof AdvancedReportFilters>(key: K, value: AdvancedReportFilters[K]) => void;
  filterOptions: FilterOptions;
  activeFilterCount: number;
  resetFilters: () => void;
  presets: ReportPreset[];
  deletePreset: (id: string) => void;
  applyPreset: (filters: AdvancedReportFilters) => void;
  presetName: string;
  setPresetName: (v: string) => void;
  onSavePreset: () => void;
}

export function ReportsFilters({
  filters,
  setFilter,
  filterOptions,
  activeFilterCount,
  resetFilters,
  presets,
  deletePreset,
  applyPreset,
  presetName,
  setPresetName,
  onSavePreset,
}: ReportsFiltersProps) {
  return (
    <motion.div variants={itemVariants}>
<Card variant="glass">
  <CardHeader className="pb-3">
    <CardTitle className="text-base flex items-center gap-2">
      <Filter aria-hidden="true" className="w-4 h-4 text-primary" /> Filtros avançados
      {activeFilterCount > 0 && <Badge variant="secondary">{activeFilterCount}</Badge>}
      {activeFilterCount > 0 && (
        <Button variant="ghost" size="sm" onClick={resetFilters} className="ml-auto gap-1 text-muted-foreground">
          <X aria-hidden="true" className="w-3 h-3" /> Limpar
        </Button>
      )}
    </CardTitle>
  </CardHeader>
  <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
    <Select value={filters.period} onValueChange={(v) => setFilter('period', v)}>
      <SelectTrigger aria-label="Período"><Calendar aria-hidden="true" className="w-4 h-4 mr-2 text-primary" /><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value="7">Últimos 7 dias</SelectItem>
        <SelectItem value="14">Últimos 14 dias</SelectItem>
        <SelectItem value="30">Últimos 30 dias</SelectItem>
        <SelectItem value="60">Últimos 60 dias</SelectItem>
        <SelectItem value="90">Últimos 90 dias</SelectItem>
      </SelectContent>
    </Select>

    <Select value={filters.status} onValueChange={(v) => setFilter('status', v)}>
      <SelectTrigger aria-label="Status"><SelectValue placeholder="Status" /></SelectTrigger>
      <SelectContent>
        <SelectItem value="all">Todos os status</SelectItem>
        {filterOptions.statuses.map((s) => (
          <SelectItem key={s} value={s}>{STATUS_LABELS[s] || s}</SelectItem>
        ))}
      </SelectContent>
    </Select>

    <Select value={filters.vehicleType} onValueChange={(v) => setFilter('vehicleType', v)}>
      <SelectTrigger aria-label="Veículo"><SelectValue placeholder="Veículo" /></SelectTrigger>
      <SelectContent>
        <SelectItem value="all">Todos os veículos</SelectItem>
        {filterOptions.vehicles.map((v) => (
          <SelectItem key={v} value={v}>{VEHICLE_LABELS[v] || v}</SelectItem>
        ))}
      </SelectContent>
    </Select>

    <Select value={filters.department} onValueChange={(v) => setFilter('department', v)}>
      <SelectTrigger aria-label="Departamento"><SelectValue placeholder="Departamento" /></SelectTrigger>
      <SelectContent>
        <SelectItem value="all">Todos os departamentos</SelectItem>
        {filterOptions.departments.map((d) => (
          <SelectItem key={d} value={d}>{d}</SelectItem>
        ))}
      </SelectContent>
    </Select>

    <Select value={filters.costCenter} onValueChange={(v) => setFilter('costCenter', v)}>
      <SelectTrigger aria-label="Centro de custo"><SelectValue placeholder="Centro de custo" /></SelectTrigger>
      <SelectContent>
        <SelectItem value="all">Todos os centros</SelectItem>
        {filterOptions.costCenters.map((c) => (
          <SelectItem key={c} value={c}>{c}</SelectItem>
        ))}
      </SelectContent>
    </Select>

    <Select value={filters.urgency} onValueChange={(v) => setFilter('urgency', v as AdvancedReportFilters['urgency'])}>
      <SelectTrigger aria-label="Urgência"><SelectValue placeholder="Urgência" /></SelectTrigger>
      <SelectContent>
        <SelectItem value="all">Urgentes e normais</SelectItem>
        <SelectItem value="urgent">Somente urgentes</SelectItem>
        <SelectItem value="normal">Somente normais</SelectItem>
      </SelectContent>
    </Select>

    <Select value={filters.driver} onValueChange={(v) => setFilter('driver', v)}>
      <SelectTrigger aria-label="Motorista"><User aria-hidden="true" className="w-4 h-4 mr-2 text-primary" /><SelectValue placeholder="Motorista" /></SelectTrigger>
      <SelectContent>
        <SelectItem value="all">Todos os motoristas</SelectItem>
        {filterOptions.drivers.map((d) => (
          <SelectItem key={d} value={d}>{d}</SelectItem>
        ))}
      </SelectContent>
    </Select>

    <div className="flex items-center gap-2">
      <Input
        type="number"
        inputMode="decimal"
        min={0}
        placeholder="Custo mín."
        value={filters.costMin}
        onChange={(e) => setFilter('costMin', e.target.value)}
        aria-label="Custo mínimo"
      />
      <span className="text-muted-foreground text-sm">—</span>
      <Input
        type="number"
        inputMode="decimal"
        min={0}
        placeholder="Custo máx."
        value={filters.costMax}
        onChange={(e) => setFilter('costMax', e.target.value)}
        aria-label="Custo máximo"
      />
    </div>

    <Input
      placeholder="Buscar cliente, pedido, endereço, motorista..."
      value={filters.search}
      onChange={(e) => setFilter('search', e.target.value)}
      className="xl:col-span-2"
    />

    {/* Presets de filtros persistidos */}
    <div className="col-span-full flex flex-wrap items-center gap-2 pt-2 border-t border-border/50 mt-1">
      <Bookmark aria-hidden="true" className="w-4 h-4 text-primary shrink-0" />
      <span className="text-sm text-muted-foreground">Presets:</span>
      {presets.length === 0 && (
        <span className="text-xs text-muted-foreground italic">Nenhum preset salvo</span>
      )}
      {presets.map((p) => (
        <Badge key={p.id} variant="secondary" className="gap-1 pr-1">
          <button
            type="button"
            className="hover:underline"
            onClick={() => applyPreset(p.filters)}
          >
            {p.name}
          </button>
          <button
            type="button"
            onClick={() => deletePreset(p.id)}
            aria-label={`Excluir preset ${p.name}`}
            className="rounded-full p-0.5 max-sm:min-h-11 max-sm:min-w-11 max-sm:flex max-sm:items-center max-sm:justify-center hover:bg-destructive/20 hover:text-destructive transition-colors"
          >
            <Trash2 aria-hidden="true" className="w-3 h-3" />
          </button>
        </Badge>
      ))}
      <div className="flex items-center gap-2 ml-auto">
        <Input
          placeholder="Nome do preset"
          value={presetName}
          onChange={(e) => setPresetName(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') onSavePreset(); }}
          className="h-8 w-40"
        />
        <Button variant="outline" size="sm" onClick={onSavePreset} disabled={!presetName.trim()} className="gap-1">
          <Save aria-hidden="true" className="w-3.5 h-3.5" /> Salvar
        </Button>
      </div>
    </div>
  </CardContent>
</Card>
    </motion.div>
  );
}
