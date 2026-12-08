export interface DataRefreshIndicatorProps {
  lastUpdated: Date | null;
  isRefreshing?: boolean;
  onRefresh?: () => void;
  autoRefreshInterval?: number;
  className?: string;
  variant?: 'compact' | 'full' | 'minimal' | 'floating' | 'inline';
  isOnline?: boolean;
  error?: string | null;
  showCountdown?: boolean;
  paused?: boolean;
  onPauseToggle?: () => void;
  refreshCount?: number;
  averageRefreshTime?: number;
  nextRefreshIn?: number;
  connectionQuality?: 'excellent' | 'good' | 'fair' | 'poor';
}

export const connectionQualityConfig = {
  excellent: { color: 'text-success', bg: 'bg-success', label: 'Excelente' },
  good: { color: 'text-success', bg: 'bg-success', label: 'Boa' },
  fair: { color: 'text-warning', bg: 'bg-warning', label: 'Regular' },
  poor: { color: 'text-destructive', bg: 'bg-destructive', label: 'Fraca' },
};
