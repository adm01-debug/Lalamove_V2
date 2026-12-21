import { forwardRef, memo } from 'react';
import { TruncateText } from '@/components/ui/truncate-text';
import { motion } from 'framer-motion';
import { BadgeCheck, Eye, Trash2, AlertCircle, Clock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { Alert } from '@/types';
import {
  alertIcons,
  severityConfig,
  alertTypeLabels,
  formatTimeAgo,
  type ViewMode,
} from '@/hooks/useAlertGrouping';
interface AlertListItemProps {
  alert: Alert;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onMarkAsRead: (id: string) => void;
  onDismiss: (id: string) => void;
  onViewDetails: (alert: Alert) => void;
  onAcknowledge: (id: string) => void;
  viewMode: ViewMode;
}

/**
 * Memoizado: a lista de alertas recebe atualização em tempo real e, sem isso,
 * marcar um alerta como lido redesenhava todos os cartões da lista.
 */
export const AlertListItem = memo(
  forwardRef<HTMLDivElement, AlertListItemProps>(function AlertListItem(
    {
      alert,
      isSelected,
      onSelect,
      onMarkAsRead,
      onDismiss,
      onViewDetails,
      onAcknowledge,
      viewMode,
    },
    ref,
  ) {
    const Icon = alertIcons[alert.type] || AlertCircle;
    const severity = severityConfig[alert.severity];

    if (viewMode === 'compact') {
      return (
        <motion.div
          ref={ref}
          layout
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, x: -100 }}
          className={cn(
            'flex items-center gap-2 p-2 rounded-lg transition-all cursor-pointer hover:bg-secondary/30 active:bg-secondary/50',
            isSelected && 'bg-primary/10 ring-1 ring-primary/30',
            !alert.isRead && 'bg-gradient-to-r from-primary/5 to-transparent',
          )}
          onClick={() => onViewDetails(alert)}
        >
          <Checkbox
            checked={isSelected}
            onCheckedChange={() => onSelect(alert.id)}
            onClick={(e) => e.stopPropagation()}
            className="h-4 w-4"
          />
          <div className={cn('p-1.5 rounded-md', severity.bgColor)}>
            <Icon className={cn('w-3 h-3', severity.color)} />
          </div>
          <div className="flex-1 min-w-0">
            <TruncateText
              as="p"
              title={alert.title}
              className={cn(
                'text-xs font-medium',
                !alert.isRead ? 'text-foreground' : 'text-muted-foreground',
              )}
            >
              {alert.title}
            </TruncateText>
          </div>
          <span className="text-xs text-muted-foreground shrink-0">
            {formatTimeAgo(alert.createdAt)}
          </span>
          {alert.acknowledgedAt && (
            <BadgeCheck className="w-3 h-3 text-success shrink-0" aria-label="Reconhecido" />
          )}
          {!alert.isRead && <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />}
        </motion.div>
      );
    }

    return (
      <motion.div
        ref={ref}
        layout
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, x: -100 }}
        className={cn(
          'group flex items-start gap-3 p-3 rounded-lg border transition-all cursor-pointer hover:bg-secondary/20',
          isSelected && 'bg-primary/10 ring-1 ring-primary/30 border-primary/30',
          !alert.isRead && 'border-l-2',
          !alert.isRead && alert.severity === 'CRITICAL' && 'border-l-destructive',
          !alert.isRead && alert.severity === 'WARNING' && 'border-l-warning',
          !alert.isRead && alert.severity === 'INFO' && 'border-l-info',
          alert.isRead && 'border-border/30 opacity-70',
        )}
        onClick={() => onMarkAsRead(alert.id)}
      >
        <Checkbox
          checked={isSelected}
          onCheckedChange={() => onSelect(alert.id)}
          onClick={(e) => e.stopPropagation()}
          className="mt-1"
        />
        <div
          className={cn(
            'p-2 rounded-lg shrink-0',
            severity.bgColor,
            severity.borderColor,
            'border',
          )}
        >
          <Icon className={cn('w-4 h-4', severity.color)} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <TruncateText
              as="h4"
              title={alert.title}
              className={cn(
                'font-semibold text-sm',
                !alert.isRead ? 'text-foreground' : 'text-muted-foreground',
              )}
            >
              {alert.title}
            </TruncateText>
            {!alert.isRead && (
              <span className="w-2 h-2 rounded-full bg-primary animate-pulse shrink-0" />
            )}
            {alert.acknowledgedAt && (
              <Badge variant="success" className="text-xs gap-1">
                <BadgeCheck aria-hidden="true" className="w-3 h-3" />
                Reconhecido
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground line-clamp-1 mb-2">{alert.message}</p>
          <div className="flex items-center gap-2 flex-wrap">
            <Badge
              variant={
                severity.color.includes('destructive')
                  ? 'destructive'
                  : severity.color.includes('warning')
                    ? 'warning'
                    : 'info'
              }
              className="text-xs"
            >
              {alertTypeLabels[alert.type]}
            </Badge>
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              <Clock aria-hidden="true" className="w-3 h-3" />
              {formatTimeAgo(alert.createdAt)}
            </span>
            {alert.orderId && (
              <span className="text-xs font-mono bg-secondary/50 px-1.5 py-0.5 rounded">
                {alert.orderId}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity shrink-0">
          {!alert.acknowledgedAt && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Reconhecer alerta"
              title="Reconhecer (cancela o escalonamento)"
              className="h-7 w-7 text-success hover:bg-success/10"
              onClick={(e) => {
                e.stopPropagation();
                onAcknowledge(alert.id);
              }}
            >
              <BadgeCheck aria-hidden="true" className="w-3.5 h-3.5" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            aria-label="Ver detalhes do alerta"
            className="h-7 w-7"
            onClick={(e) => {
              e.stopPropagation();
              onViewDetails(alert);
            }}
          >
            <Eye aria-hidden="true" className="w-3.5 h-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Dispensar alerta"
            className="h-7 w-7 text-destructive hover:bg-destructive/10"
            onClick={(e) => {
              e.stopPropagation();
              onDismiss(alert.id);
            }}
          >
            <Trash2 aria-hidden="true" className="w-3.5 h-3.5" />
          </Button>
        </div>
      </motion.div>
    );
  }),
);
