import {
  Mail,
  MessageCircle,
  Hash,
  Briefcase,
  Webhook,
  CheckCircle2,
  XCircle,
  Clock,
  Send,
  AlertTriangle,
  Hourglass,
  Ban,
  Eye,
  MessageSquare,
  Smartphone,
  Users,
} from 'lucide-react';
import { alertTypeLabels } from '@/hooks/useAlertGrouping';

export const channelIcons: Record<string, React.ElementType> = {
  whatsapp: MessageCircle,
  sms: MessageSquare,
  email: Mail,
  slack: Hash,
  zapp_grupo: Users,
  zapp_message: Smartphone,
  // 'bitrix24' fica so como rotulo de historico: o canal saiu do despacho
  // (aviso interno agora e WhatsApp pelo Zapp Web V2). Linhas antigas de
  // alerts_sent continuam legiveis.
  bitrix24: Briefcase,
  n8n: Webhook,
};

export const channelLabels: Record<string, string> = {
  whatsapp: 'WhatsApp',
  sms: 'SMS',
  email: 'Email',
  slack: 'Slack',
  zapp_grupo: 'Zapp (grupos)',
  zapp_message: 'Zapp (colaborador)',
  bitrix24: 'Bitrix24 (desativado)',
  n8n: 'N8N',
};

export const channelColors: Record<string, string> = {
  whatsapp: 'bg-success/10 text-success border-success/30',
  sms: 'bg-primary/10 text-primary border-primary/30',
  email: 'bg-info/10 text-info border-info/30',
  slack: 'bg-accent/10 text-accent border-accent/30',
  zapp_grupo: 'bg-success/10 text-success border-success/30',
  zapp_message: 'bg-success/10 text-success border-success/30',
  bitrix24: 'bg-warning/10 text-warning border-warning/30',
  n8n: 'bg-primary/10 text-primary border-primary/30',
};

export const statusConfig: Record<
  string,
  { icon: React.ElementType; color: string; label: string }
> = {
  pending: { icon: Clock, color: 'text-warning', label: 'Pendente' },
  sent: { icon: Send, color: 'text-info', label: 'Enviado' },
  delivered: { icon: CheckCircle2, color: 'text-success', label: 'Entregue' },
  failed: { icon: XCircle, color: 'text-destructive', label: 'Falhou' },
  queued: { icon: Hourglass, color: 'text-info', label: 'Na fila' },
  read: { icon: Eye, color: 'text-success', label: 'Lida' },
  uncertain: { icon: AlertTriangle, color: 'text-warning', label: 'Incerta' },
  expired: { icon: Clock, color: 'text-muted-foreground', label: 'Expirada' },
  suppressed: { icon: Ban, color: 'text-muted-foreground', label: 'Suprimida' },
};

// Rótulos vêm do mapa único de useAlertGrouping: antes era uma lista local com 6 tipos
// e o operador via o enum cru ("MISSING_POD") para todo o resto.
export const alertTypeLabel = (tipo: string) =>
  alertTypeLabels[tipo as keyof typeof alertTypeLabels] || tipo;
