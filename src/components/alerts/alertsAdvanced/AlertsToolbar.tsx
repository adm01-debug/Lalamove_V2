import {
  ChevronDown,
  ListFilter,
  Layers,
  LayoutGrid,
  List,
  Volume2,
  VolumeX,
  RefreshCw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuCheckboxItem,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { type GroupBy, type SortBy, type ViewMode } from '@/hooks/useAlertGrouping';
interface AlertsToolbarProps {
  groupBy: GroupBy;
  setGroupBy: (v: GroupBy) => void;
  sortBy: SortBy;
  setSortBy: (v: SortBy) => void;
  viewMode: ViewMode;
  setViewMode: (v: ViewMode) => void;
  soundEnabled: boolean;
  setSoundEnabled: (v: boolean) => void;
  onRefresh: () => void;
  isRefreshing: boolean;
}

export function AlertsToolbar({
  groupBy,
  setGroupBy,
  sortBy,
  setSortBy,
  viewMode,
  setViewMode,
  soundEnabled,
  setSoundEnabled,
  onRefresh,
  isRefreshing,
}: AlertsToolbarProps) {
  return (
    <div className="flex items-center justify-between gap-2 flex-wrap">
      <div className="flex items-center gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-8 text-xs">
              <Layers aria-hidden="true" className="w-3.5 h-3.5 mr-1.5" />
              Agrupar
              <ChevronDown aria-hidden="true" className="w-3 h-3 ml-1" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuCheckboxItem
              checked={groupBy === 'none'}
              onCheckedChange={() => setGroupBy('none')}
            >
              Sem agrupamento
            </DropdownMenuCheckboxItem>
            <DropdownMenuCheckboxItem
              checked={groupBy === 'severity'}
              onCheckedChange={() => setGroupBy('severity')}
            >
              Por severidade
            </DropdownMenuCheckboxItem>
            <DropdownMenuCheckboxItem
              checked={groupBy === 'type'}
              onCheckedChange={() => setGroupBy('type')}
            >
              Por tipo
            </DropdownMenuCheckboxItem>
            <DropdownMenuCheckboxItem
              checked={groupBy === 'time'}
              onCheckedChange={() => setGroupBy('time')}
            >
              Por período
            </DropdownMenuCheckboxItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-8 text-xs">
              <ListFilter aria-hidden="true" className="w-3.5 h-3.5 mr-1.5" />
              Ordenar
              <ChevronDown aria-hidden="true" className="w-3 h-3 ml-1" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuCheckboxItem
              checked={sortBy === 'newest'}
              onCheckedChange={() => setSortBy('newest')}
            >
              Mais recentes
            </DropdownMenuCheckboxItem>
            <DropdownMenuCheckboxItem
              checked={sortBy === 'oldest'}
              onCheckedChange={() => setSortBy('oldest')}
            >
              Mais antigos
            </DropdownMenuCheckboxItem>
            <DropdownMenuCheckboxItem
              checked={sortBy === 'severity'}
              onCheckedChange={() => setSortBy('severity')}
            >
              Por prioridade
            </DropdownMenuCheckboxItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="flex items-center gap-1">
        <div className="flex items-center border rounded-lg p-0.5">
          <Button
            variant={viewMode === 'list' ? 'secondary' : 'ghost'}
            size="icon"
            aria-label="Visualização em lista"
            className="h-7 w-7"
            onClick={() => setViewMode('list')}
          >
            <List aria-hidden="true" className="w-3.5 h-3.5" />
          </Button>
          <Button
            variant={viewMode === 'compact' ? 'secondary' : 'ghost'}
            size="icon"
            aria-label="Visualização compacta"
            className="h-7 w-7"
            onClick={() => setViewMode('compact')}
          >
            <LayoutGrid aria-hidden="true" className="w-3.5 h-3.5" />
          </Button>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label={soundEnabled ? 'Desativar som' : 'Ativar som'}
          className="h-8 w-8"
          onClick={() => setSoundEnabled(!soundEnabled)}
        >
          {soundEnabled ? (
            <Volume2 aria-hidden="true" className="w-4 h-4" />
          ) : (
            <VolumeX aria-hidden="true" className="w-4 h-4 text-muted-foreground" />
          )}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Atualizar alertas"
          className="h-8 w-8"
          onClick={onRefresh}
          disabled={isRefreshing}
        >
          <RefreshCw aria-hidden="true" className={cn('w-4 h-4', isRefreshing && 'animate-spin')} />
        </Button>
      </div>
    </div>
  );
}
