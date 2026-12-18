import { logger } from '@/utils/logger';
import { isInQuietHours } from '@/components/notifications/quietHours';
import { isTypeEnabled } from '@/components/notifications/typePreferences';
import { useState, useEffect, useCallback } from 'react';


export type NotificationPermission = 'default' | 'granted' | 'denied';
// Etapa 176: severidade tem uma unica definicao, em @/types (derivada de alert_severity).
import type { AlertSeverity } from '@/types';
export type { AlertSeverity };

interface NotificationOptions {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  requireInteraction?: boolean;
  silent?: boolean;
  vibrate?: number[];
  data?: Record<string, unknown>;
  actions?: Array<{ action: string; title: string; icon?: string }>;
}

const STORAGE_KEY = 'push_notification_settings';

export interface PushSettings {
  enabled: boolean;
  criticalOnly: boolean;
  showBadge: boolean;
  vibrate: boolean;
  groupByType: boolean;
}

const defaultSettings: PushSettings = {
  enabled: true,
  criticalOnly: false,
  showBadge: true,
  vibrate: true,
  groupByType: true,
};

// Get push settings from localStorage
export const getPushSettings = (): PushSettings => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      return { ...defaultSettings, ...JSON.parse(stored) };
    }
  } catch (error) {
    logger.error('Error reading push settings:', error);
  }
  return defaultSettings;
};

// Save push settings to localStorage
export const savePushSettings = (settings: PushSettings): void => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    window.dispatchEvent(new CustomEvent('pushSettingsChanged', { detail: settings }));
  } catch (error) {
    logger.error('Error saving push settings:', error);
  }
};

// Check if browser supports notifications
export const isNotificationSupported = (): boolean => {
  return 'Notification' in window;
};

// Get current permission status
export const getNotificationPermission = (): NotificationPermission => {
  if (!isNotificationSupported()) return 'denied';
  return Notification.permission as NotificationPermission;
};

// Request notification permission
export const requestNotificationPermission = async (): Promise<NotificationPermission> => {
  if (!isNotificationSupported()) {
    logger.warn('Notifications not supported in this browser');
    return 'denied';
  }

  try {
    const permission = await Notification.requestPermission();
    return permission as NotificationPermission;
  } catch (error) {
    logger.error('Error requesting notification permission:', error);
    return 'denied';
  }
};

// Vibration patterns for different severities
const vibrationPatterns: Record<string, number[]> = {
  CRITICAL: [200, 100, 200, 100, 400],
  URGENT: [200, 100, 200],
  HIGH: [200, 100],
  MEDIUM: [150],
  LOW: [100],
};

// Mensagem que o app envia ao service worker para exibir a notificacao.
export interface PushMessage {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  requireInteraction?: boolean;
  silent?: boolean;
  data?: Record<string, unknown>;
}

/**
 * Severidade que vai no payload do service worker. `requireInteraction` sobe
 * qualquer notificacao para CRITICAL — e o SW usa o mesmo criterio para decidir
 * se a notificacao fica na tela ate o usuario agir (DT-28).
 */
const prioridadeDe = (options: NotificationOptions): string => {
  const informada = String(options.data?.priority ?? '');
  if (informada) return informada;
  return options.requireInteraction ? 'CRITICAL' : '';
};

/** Passa as preferencias do usuario (gate) e devolve a mensagem pronta para o SW. */
const mensagemDe = (options: NotificationOptions): PushMessage | null => {
  const settings = getPushSettings();
  if (!settings.enabled) {
    logger.log('Push notifications disabled by user');
    return null;
  }

  // A8: horas de silencio e tipos desligados vem dos modulos que a tela edita
  // (`quietHours.ts` / `typePreferences.ts`). Antes esta funcao relia o
  // localStorage por conta propria — e comparava a hora em formato 12h,
  // enquanto o seletor grava 24h, entao o silencio nunca batia a hora certa.
  // `requireInteraction` conta como critico: o service worker usa o mesmo
  // criterio para escolher a prioridade (DT-28), entao o gate tem que enxergar
  // a prioridade ja resolvida — senao um alerta critico sem `data.priority`
  // explicito morre no silencio enquanto o SW o trataria como critico.
  if (isInQuietHours() && prioridadeDe(options) !== 'CRITICAL') {
    logger.log('Notification blocked during quiet hours');
    return null;
  }

  const notificationType = options.data?.notificationType as string | undefined;
  if (notificationType && !isTypeEnabled(notificationType)) {
    logger.log(`Notification type ${notificationType} is disabled`);
    return null;
  }

  return {
    title: options.title,
    body: options.body,
    icon: options.icon || '/favicon.ico',
    badge: settings.showBadge ? (options.badge || '/favicon.ico') : undefined,
    tag: options.tag,
    requireInteraction: options.requireInteraction ?? ['CRITICAL', 'URGENT'].includes(String(options.data?.priority ?? '')),
    silent: options.silent ?? false,
    data: { ...options.data, priority: prioridadeDe(options), url: rotaDaNotificacao(options.data) },
  };
};

/** Rota do app que o clique na notificacao deve abrir. */
const rotaDaNotificacao = (data?: Record<string, unknown>): string => {
  switch (data?.type) {
    case 'approval':
      return '/approvals';
    case 'alert':
      return '/alerts';
    case 'driver':
      return '/drivers';
    case 'order':
      return '/orders';
    default:
      return '/';
  }
};

/**
 * Mostra a notificacao PELO SERVICE WORKER, nao pela janela.
 *
 * Antes (DT-28) o app chamava `new Notification(...)` direto: isso exige uma
 * aba aberta e em primeiro plano no celular, e morre quando a tela bloqueia ou
 * o app vai para segundo plano — justamente quando o alerta critico importa.
 * `registration.showNotification` e o caminho que o Android/Chrome honram com
 * o app em segundo plano; sem service worker (ou em navegador sem registro),
 * cai de volta para a janela para nao perder o aviso.
 */
export const showNotification = async (options: NotificationOptions): Promise<Notification | null> => {
  const mensagem = mensagemDe(options);
  if (!mensagem) return null;

  const settings = getPushSettings();
  const prioridade = mensagem.data?.priority as string | undefined;
  if (settings.vibrate && prioridade && 'vibrate' in navigator) {
    const pattern = vibrationPatterns[prioridade];
    if (pattern) navigator.vibrate(pattern);
  }

  const registration = typeof navigator !== 'undefined' && 'serviceWorker' in navigator
    ? await navigator.serviceWorker.getRegistration().catch(() => undefined)
    : undefined;

  if (registration) {
    await registration.showNotification(mensagem.title, {
      body: mensagem.body,
      icon: mensagem.icon,
      badge: mensagem.badge,
      tag: mensagem.tag,
      requireInteraction: mensagem.requireInteraction,
      silent: mensagem.silent,
      data: mensagem.data,
    } as NotificationOptions & { renotify?: boolean });
    // O SW exibiu; nao ha objeto Notification para devolver no app.
    return null;
  }

  return mostrarNaJanela(mensagem);
};

/** Fallback: sem service worker, a notificacao nasce da propria aba. */
const mostrarNaJanela = (mensagem: PushMessage): Notification | null => {
  try {
    const priority = mensagem.data?.priority as string;

    const notificationOptions: globalThis.NotificationOptions = {
      body: mensagem.body,
      icon: mensagem.icon || '/favicon.ico',
      badge: mensagem.badge,
      tag: mensagem.tag,
      requireInteraction: mensagem.requireInteraction ?? ['CRITICAL', 'URGENT'].includes(priority || ''),
      silent: mensagem.silent ?? false,
      data: mensagem.data,
    };

    const notification = new Notification(mensagem.title, notificationOptions);

    notification.onclick = () => {
      window.focus();
      notification.close();
      
      // Navigate based on notification type
      const data = mensagem.data;
      if (data?.type === 'approval') {
        window.location.href = '/approvals';
      } else if (data?.type === 'alert') {
        window.location.href = '/alerts';
      } else if (data?.type === 'driver') {
        window.location.href = '/drivers';
      } else if (data?.type === 'order') {
        window.location.href = '/orders';
      }
    };

    // Auto-close non-critical notifications
    if (!['CRITICAL', 'URGENT'].includes(priority || '')) {
      setTimeout(() => notification.close(), 10000);
    }

    return notification;
  } catch (error) {
    logger.error('Error showing notification:', error);
    return null;
  }

};

// Show critical alert notification
export const showCriticalAlertNotification = async (
  priority: string,
  driverName: string,
  riskScore: number,
  orderId?: string
): Promise<void> => {
  const settings = getPushSettings();
  
  // If criticalOnly is enabled, only show for CRITICAL and URGENT
  if (settings.criticalOnly && !['CRITICAL', 'URGENT'].includes(priority)) {
    return;
  }

  const priorityLabels: Record<string, string> = {
    CRITICAL: '🚨 CRÍTICO',
    URGENT: '⚠️ URGENTE',
    HIGH: '🔴 ALTO',
    MEDIUM: '🟡 MÉDIO',
    LOW: '🟢 BAIXO',
  };

  const priorityLabel = priorityLabels[priority] || priority;

  await showNotification({
    title: `${priorityLabel}: Aprovação Pendente`,
    body: `${driverName} - Risco: ${riskScore.toFixed(1)}${orderId ? `\nPedido: ${orderId.slice(0, 8)}...` : ''}`,
    tag: `approval-${orderId || Date.now()}`,
    requireInteraction: ['CRITICAL', 'URGENT'].includes(priority),
    data: {
      type: 'approval',
      priority,
      driverName,
      riskScore,
      orderId,
    },
  });
};

// React hook for push notifications
export const usePushNotifications = () => {
  const [permission, setPermission] = useState<NotificationPermission>(getNotificationPermission);
  const [settings, setSettings] = useState<PushSettings>(getPushSettings);
  const [isSupported] = useState(isNotificationSupported);

  useEffect(() => {
    const handleChange = (event: CustomEvent<PushSettings>) => {
      setSettings(event.detail);
    };

    window.addEventListener('pushSettingsChanged', handleChange as EventListener);
    return () => {
      window.removeEventListener('pushSettingsChanged', handleChange as EventListener);
    };
  }, []);

  const requestPermission = useCallback(async () => {
    const newPermission = await requestNotificationPermission();
    setPermission(newPermission);
    return newPermission;
  }, []);

  const updateSettings = useCallback((newSettings: Partial<PushSettings>) => {
    const updated = { ...settings, ...newSettings };
    setSettings(updated);
    savePushSettings(updated);
  }, [settings]);

  const toggleEnabled = useCallback(() => {
    updateSettings({ enabled: !settings.enabled });
  }, [settings.enabled, updateSettings]);

  const toggleCriticalOnly = useCallback(() => {
    updateSettings({ criticalOnly: !settings.criticalOnly });
  }, [settings.criticalOnly, updateSettings]);

  const toggleVibrate = useCallback(() => {
    updateSettings({ vibrate: !settings.vibrate });
  }, [settings.vibrate, updateSettings]);

  const toggleBadge = useCallback(() => {
    updateSettings({ showBadge: !settings.showBadge });
  }, [settings.showBadge, updateSettings]);

  const sendTestNotification = useCallback(async (): Promise<boolean> => {
    if (permission !== 'granted') {
      logger.warn('Permission not granted for test notification');
      return false;
    }

    await showNotification({
      title: '🔔 Teste de Notificação',
      body: 'As notificações push estão funcionando corretamente!',
      tag: 'test-notification',
      requireInteraction: false,
      data: {
        type: 'test',
        priority: 'MEDIUM',
      },
    });
    return true;
  }, [permission]);

  // Show alert notification with severity-based styling
  const showAlertNotification = useCallback((
    severity: AlertSeverity,
    title: string,
    message: string,
    data?: Record<string, unknown>
  ) => {
    const severityConfig = {
      CRITICAL: { emoji: '🚨', priority: 'CRITICAL' },
      WARNING: { emoji: '⚠️', priority: 'URGENT' },
      INFO: { emoji: 'ℹ️', priority: 'LOW' },
    };

    const config = severityConfig[severity];

    return showNotification({
      title: `${config.emoji} ${title}`,
      body: message,
      tag: `alert-${Date.now()}`,
      data: {
        type: 'alert',
        priority: config.priority,
        severity,
        notificationType: 'critical_alert',
        ...data,
      },
    });
  }, []);

  return {
    isSupported,
    permission,
    settings,
    isEnabled: settings.enabled && permission === 'granted',
    requestPermission,
    updateSettings,
    toggleEnabled,
    toggleCriticalOnly,
    toggleVibrate,
    toggleBadge,
    sendTestNotification,
    showNotification,
    showCriticalAlertNotification,
    showAlertNotification,
  };
};
