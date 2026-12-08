import { Bell, CheckCircle, AlertTriangle, Clock, XCircle, ChevronRight, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useActiveAlerts, useAlertActions } from '@/hooks/useActiveAlerts';
import { motion, AnimatePresence } from 'framer-motion';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

const getSeverityConfig = (severity: string) => {
  switch (severity) {
    case 'CRITICAL':
      return { 
        icon: XCircle, 
        color: 'text-destructive', 
        bg: 'bg-destructive/10',
        border: 'border-destructive/30',
        glow: 'shadow-destructive/20'
      };
    case 'WARNING':
      return { 
        icon: AlertTriangle, 
        color: 'text-warning', 
        bg: 'bg-warning/10',
        border: 'border-warning/30',
        glow: 'shadow-warning/20'
      };
    default:
      return { 
        icon: CheckCircle, 
        color: 'text-info', 
        bg: 'bg-info/10',
        border: 'border-info/30',
        glow: 'shadow-info/20'
      };
  }
};

/**
 * Sino com os alertas ativos. `useActiveAlerts` refaz a consulta a cada 30 s;
 * mantendo o hook aqui dentro, esse ciclo re-renderiza so o sino - o titulo,
 * a busca e o menu do usuario ficam parados.
 */
export function HeaderNotifications() {
  const { data: alerts = [], isLoading: alertsLoading } = useActiveAlerts();
  const { dismissMutation, markAsReadMutation } = useAlertActions();

  const unreadCount = alerts.filter(a => !a.isRead).length;

  const handleDismissAlert = (alertId: string) => {
    dismissMutation.mutate(alertId);
    toast.success('Alerta dispensado');
  };

  const handleMarkAsRead = (alertId: string) => {
    markAsReadMutation.mutate(alertId);
  };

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
              <motion.span 
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="absolute -top-1 -right-1 w-5 h-5 bg-gradient-to-r from-destructive to-destructive/80 text-destructive-foreground text-xs font-bold rounded-full flex items-center justify-center shadow-lg shadow-destructive/30 animate-pulse"
              >
                {unreadCount > 9 ? '9+' : unreadCount}
              </motion.span>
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
                <AnimatePresence mode="popLayout">
                  {alerts.slice(0, 5).map((alert, index) => {
                    const config = getSeverityConfig(alert.severity);
                    const Icon = config.icon;

                    return (
                      <motion.div
                        key={alert.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        transition={{ delay: index * 0.05 }}
                        className={`group relative p-3 mb-2 rounded-xl border ${config.border} ${config.bg} cursor-pointer hover:shadow-lg ${config.glow} transition-all duration-200`}
                        onClick={() => handleMarkAsRead(alert.id)}
                      >
                        {/* Unread indicator */}
                        {!alert.isRead && (
                          <motion.div 
                            layoutId={`unread-${alert.id}`}
                            className="absolute left-1 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-primary animate-pulse"
                          />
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
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </ScrollArea>

          {/* Footer */}
          {alerts.length > 0 && (
            <div className="p-3 border-t border-border/30 bg-gradient-to-r from-secondary/30 to-secondary/10">
              <Button 
                variant="ghost" 
                className="w-full justify-between text-sm text-muted-foreground hover:text-foreground"
                onClick={() => window.location.href = '/alerts'}
              >
                Ver todos os alertas
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          )}
        </PopoverContent>
      </Popover>

    </>
  );
}
