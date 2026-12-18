import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Bell, BellRing, CheckCircle, Clock, ChevronRight, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useActiveAlerts, useAlertActions } from '@/hooks/useActiveAlerts';
import { getSeverityConfig } from './header/header-utils';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { NotificationPreferences } from '@/components/notifications/NotificationPreferences';

/**
 * Sino com os alertas ativos. `useActiveAlerts` refaz a consulta a cada 30 s;
 * mantendo o hook aqui dentro, esse ciclo re-renderiza so o sino - o titulo,
 * a busca e o menu do usuario ficam parados.
 */
export function HeaderNotifications() {
  const { data: alerts = [], isLoading: alertsLoading } = useActiveAlerts();
  const { dismissMutation, restoreMutation, markAsReadMutation, markAsUnreadMutation } = useAlertActions();

  const unreadCount = alerts.filter(a => !a.isRead).length;

  const handleDismissAlert = useCallback(
    (alertId: string) => {
      dismissMutation.mutate(alertId);
      toast.success('Alerta dispensado', {
        duration: 8000,
        action: { label: 'Desfazer', onClick: () => restoreMutation.mutate(alertId) },
      });
    },
    [dismissMutation, restoreMutation],
  );

  const handleMarkAsRead = useCallback(
    (alertId: string) => {
      markAsReadMutation.mutate(alertId);
      toast.success('Alerta marcado como lido', {
        duration: 8000,
        action: {
          label: 'Desfazer',
          onClick: () => {
            markAsUnreadMutation.mutate(alertId);
          },
        },
      });
    },
    [markAsReadMutation, markAsUnreadMutation],
  );

  return (
    <>
      {/* Notifications Popover */}
      <Popover>
        <PopoverTrigger asChild>
          <Button 
            variant="ghost" 
            size="icon" 
            className="relative rounded-xl bg-secondary/30 border border-border/30 hover:bg-secondary/50 hover:border-primary/30 transition-all duration-200 h-10 w-10"
            aria-label={unreadCount > 0 ? `Notificações (${unreadCount} não lidas)` : 'Notificações'}
          >
            <Bell className="w-5 h-5 text-muted-foreground" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-gradient-to-r from-destructive to-destructive/80 text-destructive-foreground text-xs font-bold rounded-full flex items-center justify-center shadow-lg shadow-destructive/30 animate-pulse"
              >
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent 
          align="end" 
          className="w-[90vw] max-w-[380px] p-0 bg-background/95 backdrop-blur-xl border-border/50 shadow-2xl shadow-black/20"
          sideOffset={8}
        >
          {/* Header */}
          <div className="relative p-4 border-b border-border/30">
            <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-accent/5 to-info/5" />
            <div className="relative flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
                  <Bell className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground">Notificações</h3>
                  <p className="text-xs text-muted-foreground">
                    {unreadCount > 0 ? `${unreadCount} não lidos` : 'Tudo em dia'}
                  </p>
                </div>
              </div>
              {alerts.length > 0 && (
                <Badge variant="secondary" className="text-xs">
                  {alerts.length} alertas
                </Badge>
              )}
            </div>
          </div>

          {/* Alerts List */}
          <ScrollArea className="max-h-[50vh] md:max-h-80">
            {alertsLoading ? (
              <div className="p-6 flex items-center justify-center">
                <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
              </div>
            ) : alerts.length === 0 ? (
              <div className="p-8 text-center">
                <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-gradient-to-br from-success/10 to-success/5 flex items-center justify-center">
                  <CheckCircle className="w-6 h-6 text-success" />
                </div>
                <p className="text-sm font-medium text-foreground">Nenhum alerta ativo</p>
                <p className="text-xs text-muted-foreground mt-1">Você está em dia!</p>
              </div>
            ) : (
              <div className="p-2">
                  {alerts.slice(0, 5).map((alert) => {
                    const config = getSeverityConfig(alert.severity);
                    const Icon = config.icon;

                    return (
                      <div
                        key={alert.id}
                        role="button"
                        tabIndex={0}
                        className={`group relative p-3 mb-2 rounded-xl border ${config.border} ${config.bg} cursor-pointer hover:shadow-lg ${config.glow} transition-all duration-200 animate-fade-up`}
                        onClick={() => handleMarkAsRead(alert.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleMarkAsRead(alert.id);
                          }
                        }}
                      >
                        {/* Unread indicator */}
                        {!alert.isRead && (
                          <div className="absolute left-1 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                        )}

                        <div className="flex items-start gap-3">
                          <div className={`w-8 h-8 rounded-lg ${config.bg} flex items-center justify-center flex-shrink-0`}>
                            <Icon className={`w-4 h-4 ${config.color}`} />
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <h4 className={`text-sm font-medium truncate ${!alert.isRead ? 'text-foreground' : 'text-muted-foreground'}`}>
                                {alert.title}
                              </h4>
                              <Badge 
                                variant={alert.severity === 'CRITICAL' ? 'destructive' : alert.severity === 'WARNING' ? 'default' : 'secondary'}
                                className="text-xs px-1.5 py-0 flex-shrink-0"
                              >
                                {alert.severity}
                              </Badge>
                            </div>
                            <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
                              {alert.message}
                            </p>
                            <div className="flex items-center justify-between mt-2">
                              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                <Clock className="w-3 h-3" />
                                {formatDistanceToNow(alert.createdAt, { addSuffix: true, locale: ptBR })}
                              </div>
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label="Dispensar alerta"
                                className="w-6 h-6 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 group-focus-within:opacity-100 transition-opacity"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDismissAlert(alert.id);
                                }}
                              >
                                <Trash2 className="w-3 h-3 text-muted-foreground hover:text-destructive" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </ScrollArea>

          {/* Footer */}
          {alerts.length > 0 && (
            <div className="p-3 border-t border-border/30 bg-gradient-to-r from-secondary/30 to-secondary/10">
              <Button
                asChild
                variant="ghost"
                className="w-full justify-between text-sm text-muted-foreground hover:text-foreground"
              >
                <Link to="/alerts">
                  Ver todos os alertas
                  <ChevronRight className="w-4 h-4" />
                </Link>
              </Button>
            </div>
          )}
        </PopoverContent>
      </Popover>

      {/* Item 738: a tela de preferencias existia mas nunca era renderizada —
          o silencio e os tipos ficavam gravados sem o usuario ter onde mexer.
          Fica fora do Popover para o clique na gaveta nao fechar o popover; e
          e uma gaveta sem guarda de papel, porque `/settings` exige manager. */}
      <NotificationPreferences
        trigger={
          <Button
            variant="ghost"
            size="icon"
            className="rounded-xl bg-secondary/30 border border-border/30 hover:bg-secondary/50 hover:border-primary/30 transition-all duration-200 h-10 w-10"
            aria-label="Preferências de notificação"
            title="Preferências de notificação"
          >
            <BellRing className="w-4 h-4" />
          </Button>
        }
      />
    </>
  );
}
