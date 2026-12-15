import { AlertCircle, AlertTriangle, Bell, Info, Settings } from 'lucide-react';

// Catalogo dos tipos de notificacao. Fica fora do componente porque as
// preferencias tambem sao lidas em `typePreferences.ts` (chamado no boot po
// `useRealtimeSubscriptions`), que nao pode arrastar o componente inteiro.
export const NOTIFICATION_TYPES = [
  {
    id: 'approval_request',
    label: 'Solicitações de Aprovação',
    description: 'Novas solicitações de aprovação de motoristas',
    icon: AlertCircle,
    defaultEnabled: true,
  },
  {
    id: 'critical_alert',
    label: 'Alertas Críticos',
    description: 'Alertas de segurança e incidentes graves',
    icon: AlertTriangle,
    defaultEnabled: true,
  },
  {
    id: 'driver_update',
    label: 'Atualizações de Motoristas',
    description: 'Mudanças de status e avaliações',
    icon: Bell,
    defaultEnabled: true,
  },
  {
    id: 'order_status',
    label: 'Status de Pedidos',
    description: 'Atualizações de entregas em andamento',
    icon: Info,
    defaultEnabled: false,
  },
  {
    id: 'system_notification',
    label: 'Notificações do Sistema',
    description: 'Manutenção e atualizações do sistema',
    icon: Settings,
    defaultEnabled: false,
  },
];
