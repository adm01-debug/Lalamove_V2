import {
  AlertCircle,
  AlertTriangle,
  BadgeCheck,
  Bell,
  Clock,
  FileWarning,
  MapPin,
  MessageSquare,
  Navigation,
  PlugZap,
  Shield,
  UserMinus,
  Wallet,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { Alert, AlertType } from '@/types';

const severityStyles: Record<Alert['severity'], { badge: 'destructive' | 'warning' | 'info' }> = {
  CRITICAL: { badge: 'destructive' },
  WARNING: { badge: 'warning' },
  INFO: { badge: 'info' },
};

const alertIcons: Record<AlertType, typeof AlertTriangle> = {
  DRIVER_BLOCKED: Shield,
  ROUTE_DEVIATION: MapPin,
  DRIVER_STOPPED: Clock,
  LATE_DELIVERY: AlertCircle,
  APPROVAL_REQUIRED: AlertTriangle,
  ORDER_CANCELLED: X,
  INTEGRATION_FAILURE: PlugZap,
  DRIVER_APPROACHING_PICKUP: Navigation,
  DRIVER_ARRIVED_PICKUP: MapPin,
  DRIVER_APPROACHING_DELIVERY: Navigation,
  DRIVER_ARRIVED_DELIVERY: MapPin,
  ETA_DELAY: Clock,
  SUPPLIER_DELAY_NOTICE: Clock,
  MISSING_POD: FileWarning,
  GEO_BUDGET_WARNING: Wallet,
  DRIVER_ASSIGNED: Bell,
  DRIVER_NO_CONFIRMATION: Clock,
  MESSAGING_BUDGET_WARNING: Wallet,
  MESSAGING_BUDGET_EXCEEDED: Wallet,
  MESSAGING_FAILURE_RATE: AlertTriangle,
  MESSAGING_CALLBACK_STUCK: Clock,
  MESSAGING_CHANNEL_DOWN: PlugZap,
  OPERATOR_ATTENTION: MessageSquare,
  DRIVER_OPT_OUT: UserMinus,
  NAVIGATION_REGRESSION: Navigation,
};

interface AlertsDetailDialogProps {
  alert: Alert | null;
  onClose: () => void;
  onAcknowledge: (alertId: string) => void;
  onDismiss: (alertId: string) => void;
}

/** Detalhe de um alerta com ações de reconhecer (escalonamento) e dispensar. */
export function AlertsDetailDialog({ alert, onClose, onAcknowledge, onDismiss }: AlertsDetailDialogProps) {
  return (
    <Dialog open={Boolean(alert)} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 pr-6">
            {alert && (
              <>
                {(() => {
                  const DetailIcon = alertIcons[alert.type] || AlertCircle;
                  return <DetailIcon className="w-4 h-4 shrink-0" />;
                })()}
                <span title={alert.title} className="truncate">{alert.title}</span>
              </>
            )}
          </DialogTitle>
          <DialogDescription>Detalhes do alerta selecionado.</DialogDescription>
        </DialogHeader>

        {alert && (
          <div className="space-y-3 py-2">
            <p className="text-sm text-muted-foreground">{alert.message}</p>
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant={severityStyles[alert.severity].badge}>
                {alert.severity}
              </Badge>
              <Badge variant="secondary">{alert.type}</Badge>
              {alert.acknowledgedAt && (
                <Badge variant="success" className="gap-1">
                  <BadgeCheck aria-hidden="true" className="w-3 h-3" />
                  Reconhecido
                </Badge>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
              <span>Recebido: {alert.createdAt.toLocaleString('pt-BR')}</span>
              {alert.orderId && <span className="font-mono">Pedido: {alert.orderId}</span>}
              {alert.driverId && <span className="font-mono">Motorista: {alert.driverId}</span>}
            </div>
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={onClose}>Fechar</Button>
          {alert && !alert.acknowledgedAt && (
            <Button
              variant="default"
              onClick={() => {
                onAcknowledge(alert.id);
                onClose();
              }}
            >
              <BadgeCheck aria-hidden="true" className="w-4 h-4 mr-1.5" />
              Reconhecer
            </Button>
          )}
          {alert && (
            <Button
              variant="destructive"
              onClick={() => {
                onDismiss(alert.id);
                onClose();
              }}
            >
              <X aria-hidden="true" className="w-4 h-4 mr-1.5" />
              Dispensar
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
