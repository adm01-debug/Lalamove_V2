import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PullToRefresh } from '@/components/ui/pull-to-refresh';
import { useUndoableAction } from '@/components/ui/undo-toast';
import { QueryState } from '@/components/ui/query-state';
import { Bell, ChevronRight, Loader2, Sparkles } from 'lucide-react';
import { useActiveAlerts, useAlertActions, useAlertaPorId } from '@/hooks/useActiveAlerts';
import { useAlertsUrlState } from '@/hooks/useAlertsUrlState';
import { AlertsHeader } from '@/components/alerts/AlertsHeader';
import { AlertsStatsCards } from '@/components/alerts/AlertsStatsCards';
import { AlertsDetailDialog } from '@/components/alerts/AlertsDetailDialog';
import { Alert } from '@/types';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { Collapsible, CollapsibleContent } from '@/components/ui/collapsible';
import {
  AlertsToolbar,
  AlertListItem,
  AlertGroupHeader,
  BulkActionsBar,
  useAlertGrouping,
  useAlertSelection,
} from '@/components/alerts/AlertsAdvanced';
import { useQueryClient } from '@tanstack/react-query';
import { qk } from '@/lib/queryKeys';
import { useHighlightParam } from '@/hooks/useHighlightParam';
import { useOverlayParam } from '@/hooks/useOverlayParam';
import { DialogSkeleton } from '@/components/orders/DialogSkeleton';
import { concluirTarefa, iniciarTarefa } from '@/services/navigationTelemetry';

export function AlertsPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: alerts = [], isLoading, isFetching, isError, refetch } = useActiveAlerts();
  const { dismissMutation, markAsReadMutation, markAllAsReadMutation, acknowledgeMutation } = useAlertActions();
  
  const {
    severityFilter,
    groupBy,
    sortBy,
    viewMode,
    setSeverityFilter,
    setGroupBy,
    setSortBy,
    setViewMode,
  } = useAlertsUrlState();

  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set(['CRITICAL', 'WARNING', 'INFO']));
  const [detailAlert, setDetailAlert] = useState<Alert | null>(null);

  const filteredAlerts = useMemo(() => {
    return alerts.filter(alert => {
      return severityFilter === 'ALL' || alert.severity === severityFilter;
    });
  }, [alerts, severityFilter]);

  // Etapa 170 (KPI 3): a tarefa de responder alerta critico comeca quando a
  // tela mostra pelo menos um critico e fecha no reconhecimento confirmado.
  const temCritico = useMemo(
    () => alerts.some((alert) => alert.severity === 'CRITICAL'),
    [alerts],
  );
  useEffect(() => {
    if (temCritico) iniciarTarefa('responder_alerta');
  }, [temCritico]);

  // UX-146/UX-149: `?highlight=<id>` vem da busca global. Vira `?alerta=<id>`
  // (o detalhe aberto mora na URL) e o efeito abaixo abre o alerta — inclusive
  // um que esteja fora dos 20 ativos, buscado pelo id.
  const { highlightId, clearHighlight } = useHighlightParam();
  const [alertaId, abrirAlerta, fecharAlerta] = useOverlayParam('alerta');
  useEffect(() => {
    if (!highlightId) return;
    abrirAlerta(highlightId);
    clearHighlight();
  }, [highlightId, abrirAlerta, clearHighlight]);

  const { alerta: alertaDaUrl, buscando: buscandoAlerta, naoEncontrado: alertaNaoEncontrado } =
    useAlertaPorId(alertaId, alerts);
  useEffect(() => {
    if (!alertaDaUrl) return;
    // Regra desligada: o modal e estado da UI aberto em reacao a URL (?alerta=),
    // nao ha sistema externo para sincronizar aqui.
    setDetailAlert(alertaDaUrl);
  }, [alertaDaUrl]);
  const alertaAvisado = useRef<string | null>(null);
  useEffect(() => {
    if (!alertaId || !alertaNaoEncontrado || alertaAvisado.current === alertaId) return;
    alertaAvisado.current = alertaId;
    toast.error('Alerta não encontrado', {
      description: 'O link aponta para um alerta que não existe mais neste sistema.',
    });
    fecharAlerta();
  }, [alertaId, alertaNaoEncontrado, fecharAlerta]);
  const fecharDetalhe = useCallback(() => {
    setDetailAlert(null);
    fecharAlerta();
  }, [fecharAlerta]);

  const { 
    selectedIds, 
    toggleSelection, 
    selectAll, 
    deselectAll, 
    isAllSelected, 
    selectedCount 
  } = useAlertSelection(filteredAlerts);

  const groupedAlerts = useAlertGrouping(filteredAlerts, groupBy, sortBy);

  const handleRefresh = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: qk.alerts.active() });
    setLastUpdated(new Date());
  }, [queryClient]);

  const unreadCount = alerts.filter(a => !a.isRead).length;
  const criticalCount = alerts.filter(a => a.severity === 'CRITICAL').length;
  const warningCount = alerts.filter(a => a.severity === 'WARNING').length;
  const infoCount = alerts.filter(a => a.severity === 'INFO').length;

  const handleMarkAllRead = () => {
    markAllAsReadMutation.mutate();
  };

  // Undo action for critical operations
  const { execute: executeWithUndo } = useUndoableAction<string>();

  const handleDismiss = useCallback((alertId: string) => {
    const alert = alerts.find(a => a.id === alertId);
    if (!alert) {
      dismissMutation.mutate(alertId);
      return;
    }
    
    executeWithUndo({
      action: async () => {
        dismissMutation.mutate(alertId);
        return alertId;
      },
      undo: async () => {
        toast.info('Alerta restaurado');
      },
      description: `Alerta "${alert.title}" dispensado`,
      undoTimeout: 5000,
    });
  }, [alerts, dismissMutation, executeWithUndo]);

  const handleMarkAsRead = (alertId: string) => {
    markAsReadMutation.mutate(alertId);
  };

  // Reconhecer para o escalonamento automatico (RPC acknowledge_alert).
  // Etapa 170 (KPI 3): `responder_alerta` mede da tela com alerta critico aberto
  // ate o reconhecimento confirmado.
  const handleAcknowledge = useCallback((alertId: string) => {
    acknowledgeMutation.mutate(alertId, {
      onSuccess: () => concluirTarefa('responder_alerta'),
    });
  }, [acknowledgeMutation]);

  const handleBulkMarkAsRead = () => {
    selectedIds.forEach(id => {
      markAsReadMutation.mutate(id);
    });
    deselectAll();
    toast.success(`${selectedIds.size} alertas marcados como lidos`);
  };

  const handleBulkDismiss = useCallback(() => {
    const count = selectedIds.size;
    executeWithUndo({
      action: async () => {
        selectedIds.forEach(id => {
          dismissMutation.mutate(id);
        });
        deselectAll();
        return 'bulk';
      },
      undo: async () => {
        toast.info(`${count} alertas restaurados`);
      },
      description: `${count} alertas dispensados`,
      undoTimeout: 5000,
    });
  }, [selectedIds, dismissMutation, deselectAll, executeWithUndo]);

  const handleBulkArchive = () => {
    handleBulkDismiss();
  };

  const toggleGroup = (key: string) => {
    setOpenGroups(prev => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 aria-hidden="true" className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex items-center justify-center h-full">
        <QueryState isError onRetry={refetch} errorText="Não foi possível carregar os alertas." />
      </div>
    );
  }

  return (
    <PullToRefresh onRefresh={handleRefresh} className="h-full">
      <div className="p-4 md:p-6 space-y-4 md:space-y-6">
        <AlertsHeader
          lastUpdated={lastUpdated}
          isFetching={isFetching}
          onRefresh={handleRefresh}
          onMarkAllRead={handleMarkAllRead}
          unreadCount={unreadCount}
          isMarkingAllRead={markAllAsReadMutation.isPending}
        />

        <AlertsStatsCards
          total={alerts.length}
          critical={criticalCount}
          warning={warningCount}
          info={infoCount}
          severityFilter={severityFilter}
          onSelect={setSeverityFilter}
        />

        {/* Toolbar */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <Card variant="glass" className="p-3">
            <AlertsToolbar
              groupBy={groupBy}
              setGroupBy={setGroupBy}
              sortBy={sortBy}
              setSortBy={setSortBy}
              viewMode={viewMode}
              setViewMode={setViewMode}
              soundEnabled={soundEnabled}
              setSoundEnabled={setSoundEnabled}
              onRefresh={handleRefresh}
              isRefreshing={isFetching}
            />
          </Card>
        </motion.div>

        {/* Alerts List */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <Card variant="glass" className="overflow-hidden">
            <CardHeader className="relative border-b border-border/30 pb-4">
              <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-accent/5 to-info/5" />
              <div className="relative flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
                    <Sparkles aria-hidden="true" className="w-4 h-4 text-primary" />
                  </div>
                  <CardTitle className="text-lg">
                    {severityFilter === 'ALL' ? 'Todos os Alertas' : `Alertas ${severityFilter === 'CRITICAL' ? 'Críticos' : severityFilter === 'WARNING' ? 'de Aviso' : 'Informativos'}`}
                  </CardTitle>
                </div>
                <div className="flex items-center gap-2">
                  {unreadCount > 0 && (
                    <Badge variant="destructive" className="animate-pulse">
                      {unreadCount} não lido{unreadCount > 1 ? 's' : ''}
                    </Badge>
                  )}
                  <Badge variant="secondary">{filteredAlerts.length} alertas</Badge>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              {filteredAlerts.length === 0 ? (
                <EmptyState
                  icon={<Bell aria-hidden="true" className="w-6 h-6 text-success" />}
                  title="Tudo tranquilo"
                  description="Nenhum alerta nesta categoria"
                  action={
                    unreadCount > 0
                      ? {
                          label: 'Marcar todos como lidos',
                          onClick: handleMarkAllRead,
                        }
                      : undefined
                  }
                />
              ) : (
                <div className="p-4 space-y-3">
                  <AnimatePresence>
                    {groupedAlerts.map((group) => (
                      <Collapsible
                        key={group.key}
                        open={openGroups.has(group.key)}
                        onOpenChange={() => toggleGroup(group.key)}
                      >
                        <AlertGroupHeader
                          group={group}
                          isOpen={openGroups.has(group.key)}
                          onToggle={() => toggleGroup(group.key)}
                          selectedCount={group.alerts.filter(a => selectedIds.has(a.id)).length}
                          onSelectAll={() => group.alerts.forEach(a => toggleSelection(a.id))}
                        />
                        
                        <CollapsibleContent>
                          <motion.div 
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="space-y-2 pt-2 pl-2"
                          >
                            <AnimatePresence mode="popLayout">
                              {group.alerts.map((alert) => (
                                <AlertListItem
                                  key={alert.id}
                                  alert={alert}
                                  isSelected={selectedIds.has(alert.id)}
                                  onSelect={toggleSelection}
                                  onMarkAsRead={handleMarkAsRead}
                                  onDismiss={handleDismiss}
                                  onViewDetails={setDetailAlert}
                                  onAcknowledge={handleAcknowledge}
                                  viewMode={viewMode}
                                />
                              ))}
                            </AnimatePresence>
                          </motion.div>
                        </CollapsibleContent>
                      </Collapsible>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </CardContent>

            {/* Footer */}
            {filteredAlerts.length > 0 && (
              <div className="p-4 border-t border-border/30 bg-gradient-to-r from-secondary/30 to-secondary/10">
                <Button 
                  variant="ghost" 
                  onClick={() => navigate('/notification-history')}
                  className="w-full justify-between text-sm text-muted-foreground hover:text-foreground"
                >
                  <span>Ver histórico completo de alertas</span>
                  <ChevronRight aria-hidden="true" className="w-4 h-4" />
                </Button>
              </div>
            )}
          </Card>
        </motion.div>

        {/* Bulk Actions Bar */}
        <AnimatePresence>
          <BulkActionsBar
            selectedCount={selectedCount}
            totalCount={filteredAlerts.length}
            onSelectAll={selectAll}
            onDeselectAll={deselectAll}
            onMarkAsRead={handleBulkMarkAsRead}
            onDismiss={handleBulkDismiss}
            onArchive={handleBulkArchive}
            isAllSelected={isAllSelected}
          />
        </AnimatePresence>

        <AlertsDetailDialog
          alert={detailAlert}
          onClose={fecharDetalhe}
          onAcknowledge={handleAcknowledge}
          onDismiss={handleDismiss}
        />
        {buscandoAlerta && <DialogSkeleton rotulo="Buscando o alerta do link" />}
      </div>
    </PullToRefresh>
  );
}
