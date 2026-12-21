import { AnimatePresence } from 'framer-motion';
import { AlertTriangle, RefreshCw, Sparkles, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PullToRefresh } from '@/components/ui/pull-to-refresh';
import { DataRefreshIndicator } from '@/components/ui/data-refresh-indicator';
import { SearchInputWithHelp } from '@/components/ui/search-help-tooltip';
import { AdvancedFilters, defaultFilters } from '@/components/drivers/AdvancedFilters';
import { BulkActions, SelectAllHeader } from '@/components/drivers/BulkActions';
import { DriverProfileModal } from '@/components/drivers/DriverProfileModal';
import { cn } from '@/lib/utils';
import { DriverCard } from './drivers/DriverCard';
import { DriverConfirmDialog } from './drivers/DriverConfirmDialog';
import { DriverEditDialog } from './drivers/DriverEditDialog';
import { DriverStatsCards } from './drivers/DriverStatsCards';
import { LoadingSkeleton } from './drivers/LoadingSkeleton';
import { statusLabels } from './drivers/statusLabels';
import { useDriversPageController } from './drivers/useDriversPageController';
import type { DriverStatus } from '@/types';
import { useEffect, useState } from 'react';
import { usePermissions } from '@/hooks/usePermissions';
import { useDriver, type DriverWithIncidents } from '@/hooks/useDrivers';
import { useHighlightParam } from '@/hooks/useHighlightParam';
import { useOverlayParam } from '@/hooks/useOverlayParam';
import { DialogSkeleton } from '@/components/orders/DialogSkeleton';
import { toast } from 'sonner';

export function DriversPage() {
  // A policy "Managers can update drivers" (migration 20260108144121, FOR UPDATE
  // USING has_role(admin|manager)) nao cobre operator, e a rota /drivers e de
  // operator: sem o gate o item de menu apareceria e o UPDATE nao gravaria.
  const { hasRole } = usePermissions();
  const podeEditar = hasRole('admin') || hasRole('manager');
  const [motoristaEmEdicao, setMotoristaEmEdicao] = useState<DriverWithIncidents | null>(null);
  const {
    searchQuery, setSearchQuery, statusFilter, setStatusFilter,
    dialogOpen, setDialogOpen, profileDriver, setProfileDriver,
    dialogType, selectedDriver, reasonText, setReasonText,
    lastUpdated, isFetching, handleRefresh,
    advancedFilters, setAdvancedFilters, activeFilterCount, stats,
    isLoading, error, refetch,
    selectedIds, setSelectedIds, toggleSelected, filteredDrivers,
    listaProgressiva, sentinelaRef, bulkProcessing,
    handleBulkApprove, handleBulkBlock, handleBulkWhitelist, handleBulkBlacklist,
    handleBulkExport, approveMutation, blockMutation,
    addWhitelistMutation, addBlacklistMutation,
    removeWhitelistMutation, removeBlacklistMutation,
    getSwipeActions, openDialog, handleDialogConfirm,
  } = useDriversPageController();

  // UX-146/UX-149: o perfil aberto mora na URL (`?motorista=<id>`), entao F5 e
  // link compartilhado reabrem o mesmo perfil. `?highlight=<id>` (busca global)
  // vira `?motorista=<id>` e passa pelo mesmo caminho.
  const { highlightId, clearHighlight } = useHighlightParam();
  const [motoristaId, abrirMotorista, fecharMotorista] = useOverlayParam('motorista');
  useEffect(() => {
    if (!highlightId) return;
    abrirMotorista(highlightId);
    clearHighlight();
  }, [highlightId, abrirMotorista, clearHighlight]);

  // UX-147: o motorista do link pode nao estar na lista carregada/filtrada;
  // busca pelo id para abrir o perfil mesmo assim.
  const { data: motoristaDoLink, isError: erroMotoristaLink } = useDriver(motoristaId ?? '');
  useEffect(() => {
    if (!motoristaId || !motoristaDoLink) return;
    // Regra desligada: o modal e estado da UI aberto em reacao a URL (?motorista=),
    // nao ha sistema externo para sincronizar aqui.
      setProfileDriver(motoristaDoLink);
  }, [motoristaId, motoristaDoLink, setProfileDriver]);
  const motoristaNaoEncontrado = Boolean(motoristaId) && motoristaDoLink === null;
  useEffect(() => {
    if (!motoristaNaoEncontrado && !(motoristaId && erroMotoristaLink)) return;
    toast.error(
      motoristaNaoEncontrado ? 'Motorista não encontrado' : 'Não foi possível carregar o motorista do link',
      motoristaNaoEncontrado
        ? { description: 'O link aponta para um motorista que não existe mais neste sistema.' }
        : undefined,
    );
    fecharMotorista();
  }, [motoristaId, motoristaNaoEncontrado, erroMotoristaLink, fecharMotorista]);

  const abrirPerfil = (driver: DriverWithIncidents) => {
    setProfileDriver(driver);
    abrirMotorista(driver.id);
  };
  const fecharPerfil = (open: boolean) => {
    if (open) return;
    setProfileDriver(null);
    fecharMotorista();
  };

  if (isLoading) return <LoadingSkeleton />;
  if (error)
    return (
      <div className="h-full flex flex-col p-6 animate-fade-in">
        <div className="flex-1 flex items-center justify-center">
          <Card variant="glass" className="border-destructive/30 max-w-md">
            <CardContent className="p-8 text-center">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-destructive/20 to-rose/20 flex items-center justify-center mx-auto mb-4">
                <AlertTriangle aria-hidden="true" className="w-8 h-8 text-destructive" />
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">Erro ao Carregar</h3>
              <p className="text-muted-foreground">Não foi possível carregar os motoristas</p>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => void refetch()}
                disabled={isFetching}
              >
                Tentar novamente
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );

  return (
    <PullToRefresh onRefresh={handleRefresh} className="h-full">
      <div className="flex flex-col gap-4 md:gap-6 p-3 sm:p-4 md:p-6 animate-fade-in">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="relative">
              <div className="absolute inset-0 bg-gradient-to-br from-primary to-accent rounded-xl sm:rounded-2xl blur-xl opacity-50 animate-pulse" />
              <div className="relative p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl bg-gradient-to-br from-primary to-accent shadow-lg shadow-primary/25">
                <Users aria-hidden="true" className="w-5 h-5 sm:w-6 sm:h-6 text-primary-foreground" />
              </div>
            </div>
            <div className="min-w-0">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                <span className="gradient-text">Motoristas</span>
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground flex items-center gap-1.5 sm:gap-2">
                <Sparkles aria-hidden="true" className="w-3 h-3 text-accent" />
                <span className="truncate">Gerenciamento e avaliação</span>
              </p>
            </div>
          </div>
          <div className="sm:hidden">
            <DataRefreshIndicator
              lastUpdated={lastUpdated}
              isRefreshing={isFetching}
              onRefresh={handleRefresh}
              variant="minimal"
            />
          </div>
          <Card variant="glass" className="hidden sm:block px-3 sm:px-5 py-2 sm:py-3">
            <div className="flex items-center gap-3 sm:gap-5">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Atualizar lista de motoristas"
                onClick={handleRefresh}
                disabled={isFetching}
                className="h-8 w-8"
              >
                <RefreshCw aria-hidden="true" className={cn('w-4 h-4', isFetching && 'animate-spin')} />
              </Button>
              <div className="w-px h-5 bg-border" />
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="status-dot-glow bg-success" />
                <span className="text-sm font-semibold">{stats.approved}</span>
                <span className="text-xs text-muted-foreground hidden md:inline">aprovados</span>
              </div>
              <div className="w-px h-5 bg-border" />
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="status-dot-glow bg-warning" />
                <span className="text-sm font-semibold">{stats.pending}</span>
                <span className="text-xs text-muted-foreground hidden md:inline">pendentes</span>
              </div>
              <div className="w-px h-5 bg-border" />
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="status-dot-glow bg-destructive" />
                <span className="text-sm font-semibold">{stats.blocked}</span>
                <span className="text-xs text-muted-foreground hidden md:inline">bloqueados</span>
              </div>
            </div>
          </Card>
        </div>

        <div className="hidden sm:block">
          <DataRefreshIndicator
            lastUpdated={lastUpdated}
            isRefreshing={isFetching}
            onRefresh={handleRefresh}
            variant="compact"
          />
        </div>
        <DriverStatsCards stats={stats} />

        {/* Filters */}
        <Card variant="glass" className="animate-fade-up" style={{ animationDelay: '150ms' }}>
          <CardContent className="p-3 sm:p-4">
            <div className="flex flex-col gap-3 sm:gap-4">
              <SearchInputWithHelp
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Buscar por nome, telefone, placa... (? para ajuda)"
                className="flex-1"
                inputClassName="bg-secondary/50 border-border/50 h-10"
              />
              <div className="flex gap-1.5 sm:gap-2 overflow-x-auto pb-1 -mx-1 px-1 scrollbar-none">
                {['ALL', 'WHITELIST', 'APPROVED', 'PENDING_APPROVAL', 'BLOCKED', 'BLACKLIST'].map(
                  (status) => (
                    <Button
                      key={status}
                      variant={statusFilter === status ? 'gradient' : 'outline'}
                      size="sm"
                      onClick={() => setStatusFilter(status as DriverStatus | 'ALL')}
                      className={cn(
                        'shrink-0 h-8 px-2.5 sm:px-3 text-xs sm:text-sm',
                        statusFilter !== status ? 'bg-secondary/50' : '',
                      )}
                    >
                      {status === 'ALL' ? 'Todos' : statusLabels[status as DriverStatus]}
                    </Button>
                  ),
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Filtros avançados: o card filtra `filteredDrivers`, mas nunca esteve
            montado na página — o usuário não tinha como restringir por faixa de
            risco/nota, entregas, veículo, incidentes ou listas. */}
        <AdvancedFilters
          filters={advancedFilters}
          onFiltersChange={setAdvancedFilters}
          onReset={() => setAdvancedFilters(defaultFilters)}
          activeFilterCount={activeFilterCount}
        />

        {filteredDrivers.length > 0 && (
          <>
            <SelectAllHeader
              allSelected={
                filteredDrivers.length > 0 && filteredDrivers.every((d) => selectedIds.has(d.id))
              }
              someSelected={filteredDrivers.some((d) => selectedIds.has(d.id))}
              onSelectAll={(checked) => {
                const ids = filteredDrivers.map((d) => d.id);
                setSelectedIds(checked ? new Set(ids) : new Set());
              }}
              totalCount={filteredDrivers.length}
              selectedCount={filteredDrivers.filter((d) => selectedIds.has(d.id)).length}
            />
            <BulkActions
              selectedCount={selectedIds.size}
              onApprove={handleBulkApprove}
              onBlock={handleBulkBlock}
              onWhitelist={handleBulkWhitelist}
              onBlacklist={handleBulkBlacklist}
              onExport={handleBulkExport}
              onClearSelection={() => setSelectedIds(new Set())}
              isProcessing={bulkProcessing}
            />
          </>
        )}

        {filteredDrivers.length > 0 && (
          <div className="text-xs text-muted-foreground text-center py-2 animate-pulse">
            💡 Dica: Deslize os cards para ações rápidas (aprovar, bloquear, etc.)
          </div>
        )}

        {/* Drivers Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4 flex-1 overflow-y-auto">
          <AnimatePresence mode="popLayout">
            {filteredDrivers.slice(0, listaProgressiva.visiveis).map((driver, index) => {
              const { leftActions, rightActions } = getSwipeActions(driver);
              return (
                <DriverCard
                  key={driver.id}
                  driver={driver}
                  index={index}
                  leftActions={leftActions}
                  rightActions={rightActions}
                  onApprove={(id) => approveMutation.mutate(id)}
                  onOpenDialog={openDialog}
                  onEdit={podeEditar ? setMotoristaEmEdicao : undefined}
                  onRemoveWhitelist={(id) => removeWhitelistMutation.mutate(id)}
                  onRemoveBlacklist={(id) => removeBlacklistMutation.mutate(id)}
                  onViewProfile={abrirPerfil}
                  isApproving={approveMutation.isPending}
                  selected={selectedIds.has(driver.id)}
                  onSelectedChange={(checked) => toggleSelected(driver.id, checked)}
                />
              );
            })}
          </AnimatePresence>
        </div>

        {listaProgressiva.temMais && (
          <div ref={sentinelaRef} className="flex flex-col items-center gap-1 pt-2">
            <Button variant="outline" size="sm" onClick={listaProgressiva.carregarMais}>
              Mostrar mais motoristas
            </Button>
            <span className="text-xs text-muted-foreground">
              Exibindo {listaProgressiva.visiveis} de {filteredDrivers.length}
            </span>
          </div>
        )}

        {filteredDrivers.length === 0 && (
          <EmptyState
            icon={<Users aria-hidden="true" className="w-6 h-6" />}
            title="Nenhum motorista encontrado"
            description="Tente ajustar os filtros de busca"
            className="flex-1 animate-fade-in"
          />
        )}

        <DriverProfileModal
          driver={profileDriver}
          open={profileDriver !== null}
          onOpenChange={fecharPerfil}
          onApprove={(id) => {
            approveMutation.mutate(id);
            setProfileDriver(null);
            fecharMotorista();
          }}
          onBlock={(id) => {
            blockMutation.mutate({ id, reason: 'Bloqueio pelo perfil do motorista' });
            setProfileDriver(null);
            fecharMotorista();
          }}
          onWhitelist={(id) => {
            addWhitelistMutation.mutate({ id, reason: 'Whitelist pelo perfil do motorista' });
            setProfileDriver(null);
            fecharMotorista();
          }}
          onBlacklist={(id) => {
            addBlacklistMutation.mutate({ id, reason: 'Blacklist pelo perfil do motorista' });
            setProfileDriver(null);
            fecharMotorista();
          }}
        />
        {motoristaId && motoristaDoLink === undefined && !erroMotoristaLink && (
          <DialogSkeleton rotulo="Abrindo o perfil do motorista" />
        )}

        <DriverEditDialog
          driver={motoristaEmEdicao}
          open={motoristaEmEdicao !== null}
          onOpenChange={(aberto) => {
            if (!aberto) setMotoristaEmEdicao(null);
          }}
        />

        <DriverConfirmDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          dialogType={dialogType}
          selectedDriver={selectedDriver}
          reasonText={reasonText}
          onReasonChange={setReasonText}
          onConfirm={handleDialogConfirm}
        />
      </div>
    </PullToRefresh>
  );
}

