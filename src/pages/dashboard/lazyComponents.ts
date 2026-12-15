import { lazyWithRetry } from '@/lib/lazyWithRetry';
import type { ComponentType, ComponentProps } from 'react';

// Etapa 300: o dashboard e a primeira tela de quem entra. Os blocos pesados
// (recharts, framer-motion, mapa, chatbot) vao para chunks proprios e descem
// depois do primeiro paint — antes vinham no grafo estatico do entry e
// inflavam o JS inicial.
export const AlertActionCard = lazyWithRetry(() =>
  import('@/components/dashboard/AlertActionCard').then((m) => ({
    default: m.AlertActionCard as ComponentType<unknown>,
  })),
) as unknown as ComponentType<
  ComponentProps<(typeof import('@/components/dashboard/AlertActionCard'))['AlertActionCard']>
>;
export const MetricCard = lazyWithRetry(() =>
  import('@/components/dashboard/MetricCard').then((m) => ({
    default: m.MetricCard as ComponentType<unknown>,
  })),
) as unknown as ComponentType<
  ComponentProps<(typeof import('@/components/dashboard/MetricCard'))['MetricCard']>
>;
export const LiveMapPlaceholder = lazyWithRetry(() =>
  import('@/components/dashboard/LiveMapPlaceholder').then((m) => ({
    default: m.LiveMapPlaceholder as ComponentType<unknown>,
  })),
) as unknown as ComponentType<
  ComponentProps<(typeof import('@/components/dashboard/LiveMapPlaceholder'))['LiveMapPlaceholder']>
>;
export const OrdersTable = lazyWithRetry(() =>
  import('@/components/dashboard/OrdersTable').then((m) => ({
    default: m.OrdersTable as ComponentType<unknown>,
  })),
) as unknown as ComponentType<
  ComponentProps<(typeof import('@/components/dashboard/OrdersTable'))['OrdersTable']>
>;
export const ApprovalQueue = lazyWithRetry(() =>
  import('@/components/dashboard/ApprovalQueue').then((m) => ({
    default: m.ApprovalQueue as ComponentType<unknown>,
  })),
) as unknown as ComponentType<
  ComponentProps<(typeof import('@/components/dashboard/ApprovalQueue'))['ApprovalQueue']>
>;
export const AlertsPanel = lazyWithRetry(() =>
  import('@/components/dashboard/AlertsPanel').then((m) => ({
    default: m.AlertsPanel as ComponentType<unknown>,
  })),
) as unknown as ComponentType<
  ComponentProps<(typeof import('@/components/dashboard/AlertsPanel'))['AlertsPanel']>
>;
export const AIRouteChatbot = lazyWithRetry(() =>
  import('@/components/dashboard/AIRouteChatbot').then((m) => ({
    default: m.AIRouteChatbot as ComponentType<unknown>,
  })),
) as unknown as ComponentType<
  ComponentProps<(typeof import('@/components/dashboard/AIRouteChatbot'))['AIRouteChatbot']>
>;
export const ActivityTimeline = lazyWithRetry(() =>
  import('@/components/ui/activity-timeline').then((m) => ({
    default: m.ActivityTimeline as ComponentType<unknown>,
  })),
) as unknown as ComponentType<
  ComponentProps<(typeof import('@/components/ui/activity-timeline'))['ActivityTimeline']>
>;
export const PredictionCard = lazyWithRetry(() =>
  import('@/components/ui/prediction-card').then((m) => ({
    default: m.PredictionCard as ComponentType<unknown>,
  })),
) as unknown as ComponentType<
  ComponentProps<(typeof import('@/components/ui/prediction-card'))['PredictionCard']>
>;
export const PredictiveAlerts = lazyWithRetry(() =>
  import('@/components/alerts/PredictiveAlerts').then((m) => ({
    default: m.PredictiveAlerts as ComponentType<unknown>,
  })),
) as unknown as ComponentType<
  ComponentProps<(typeof import('@/components/alerts/PredictiveAlerts'))['PredictiveAlerts']>
>;
export const DashboardHeroSection = lazyWithRetry(() =>
  import('@/components/dashboard/DashboardHeroSection').then((m) => ({
    default: m.DashboardHeroSection as ComponentType<unknown>,
  })),
) as unknown as ComponentType<
  ComponentProps<
    (typeof import('@/components/dashboard/DashboardHeroSection'))['DashboardHeroSection']
  >
>;
export const QuickActionsPanel = lazyWithRetry(() =>
  import('@/components/dashboard/DashboardQuickActions').then((m) => ({
    default: m.QuickActionsPanel as ComponentType<unknown>,
  })),
) as unknown as ComponentType<
  ComponentProps<(typeof import('@/components/dashboard/DashboardQuickActions'))['QuickActionsPanel']>
>;
export const WelcomeBanner = lazyWithRetry(() =>
  import('@/components/dashboard/DashboardHeroSection').then((m) => ({
    default: m.WelcomeBanner as ComponentType<unknown>,
  })),
) as unknown as ComponentType<
  ComponentProps<(typeof import('@/components/dashboard/DashboardHeroSection'))['WelcomeBanner']>
>;
