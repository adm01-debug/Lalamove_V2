import { useState } from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Bell, RefreshCw, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { TableCell, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import type { NotificationSent } from '@/hooks/useNotificationHistory';
import { channelIcons, channelLabels, channelColors, statusConfig, alertTypeLabel } from './labels';

export function NotificationRow({ notification }: { notification: NotificationSent }) {
  const [showDetails, setShowDetails] = useState(false);

  const ChannelIcon = channelIcons[notification.channel] || Bell;
  const statusInfo = statusConfig[notification.status] || statusConfig.pending;
  const StatusIcon = statusInfo.icon;

  return (
    <>
      <TableRow className="cursor-pointer hover:bg-muted/50" onClick={() => setShowDetails(true)}>
        <TableCell>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className={cn('gap-1', channelColors[notification.channel])}>
              <ChannelIcon className="w-3 h-3" />
              {channelLabels[notification.channel] || notification.channel}
            </Badge>
          </div>
        </TableCell>
        <TableCell>
          <div className="max-w-[200px] truncate text-sm" title={notification.recipient}>{notification.recipient}</div>
        </TableCell>
        <TableCell>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex items-center gap-1.5">
                  <StatusIcon className={cn('w-4 h-4', statusInfo.color)} />
                  <span className={cn('text-sm', statusInfo.color)}>{statusInfo.label}</span>
                </div>
              </TooltipTrigger>
              {notification.error_message && (
                <TooltipContent className="max-w-xs">
                  <p className="text-xs">{notification.error_message}</p>
                </TooltipContent>
              )}
            </Tooltip>
          </TooltipProvider>
        </TableCell>
        <TableCell>
          {notification.alert ? (
            <Badge variant="outline" className="text-xs">
              {alertTypeLabel(notification.alert.type)}
            </Badge>
          ) : (
            <span className="text-muted-foreground text-sm">-</span>
          )}
        </TableCell>
        <TableCell className="text-sm text-muted-foreground">
          {notification.sent_at
            ? format(new Date(notification.sent_at), 'dd/MM HH:mm', { locale: ptBR })
            : '-'}
        </TableCell>
        <TableCell className="text-sm text-muted-foreground">
          {format(new Date(notification.created_at), 'dd/MM HH:mm:ss', { locale: ptBR })}
        </TableCell>
        <TableCell>
          {notification.retry_count && notification.retry_count > 0 ? (
            <Badge variant="outline" className="gap-1 text-xs">
              <RefreshCw aria-hidden="true" className="w-3 h-3" />
              {notification.retry_count}
            </Badge>
          ) : null}
        </TableCell>
      </TableRow>

      <Dialog open={showDetails} onOpenChange={setShowDetails}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ChannelIcon className="w-5 h-5" />
              Detalhes da Notificação
            </DialogTitle>
            <DialogDescription>
              {channelLabels[notification.channel]} para {notification.recipient}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Status</p>
                <div className="flex items-center gap-1.5 mt-1">
                  <StatusIcon className={cn('w-4 h-4', statusInfo.color)} />
                  <span className={statusInfo.color}>{statusInfo.label}</span>
                </div>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Tentativas</p>
                <p className="mt-1">{(notification.retry_count || 0) + 1}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Criado em</p>
                <p className="mt-1 text-sm">
                  {format(new Date(notification.created_at), 'dd/MM/yyyy HH:mm:ss', {
                    locale: ptBR,
                  })}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Enviado em</p>
                <p className="mt-1 text-sm">
                  {notification.sent_at
                    ? format(new Date(notification.sent_at), 'dd/MM/yyyy HH:mm:ss', {
                        locale: ptBR,
                      })
                    : '-'}
                </p>
              </div>
            </div>

            {notification.delivered_at && (
              <div>
                <p className="text-sm font-medium text-muted-foreground">Entregue em</p>
                <p className="mt-1 text-sm">
                  {format(new Date(notification.delivered_at), 'dd/MM/yyyy HH:mm:ss', {
                    locale: ptBR,
                  })}
                </p>
              </div>
            )}

            {notification.error_message && (
              <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/30">
                <p className="text-sm font-medium text-destructive flex items-center gap-1.5">
                  <AlertTriangle aria-hidden="true" className="w-4 h-4" />
                  Erro
                </p>
                <p className="mt-1 text-sm text-destructive/80">{notification.error_message}</p>
              </div>
            )}

            {typeof notification.metadata?.body_preview === 'string' &&
              notification.metadata.body_preview && (
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="text-sm font-medium text-muted-foreground">
                    Corpo enviado
                    {typeof notification.metadata.provider === 'string'
                      ? ` \u00b7 ${notification.metadata.provider}`
                      : ''}
                  </p>
                  <p className="mt-1 text-sm whitespace-pre-wrap">
                    {notification.metadata.body_preview}
                  </p>
                </div>
              )}

            {notification.alert && (
              <div className="p-3 rounded-lg bg-muted/50 border">
                <p className="text-sm font-medium text-muted-foreground">Alerta Relacionado</p>
                <p className="font-medium mt-1">{notification.alert.title}</p>
                <p className="text-sm text-muted-foreground mt-1">{notification.alert.message}</p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
