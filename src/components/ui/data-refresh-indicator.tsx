import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useState, useEffect } from 'react';
import { connectionQualityConfig, type DataRefreshIndicatorProps } from './dataRefreshIndicator/types';
import { MinimalVariant } from './dataRefreshIndicator/MinimalVariant';
import { InlineVariant } from './dataRefreshIndicator/InlineVariant';
import { CompactVariant } from './dataRefreshIndicator/CompactVariant';
import { FloatingVariant } from './dataRefreshIndicator/FloatingVariant';
import { FullVariant } from './dataRefreshIndicator/FullVariant';

// Re-export hook from dedicated file
// eslint-disable-next-line react-refresh/only-export-components
export { useDataRefresh } from '@/hooks/useDataRefresh';
export { LiveIndicator } from './dataRefreshIndicator/LiveIndicator';
export { SyncStatusBadge } from './dataRefreshIndicator/SyncStatusBadge';

export function DataRefreshIndicator({
  lastUpdated,
  isRefreshing = false,
  onRefresh,
  autoRefreshInterval,
  className,
  variant = 'compact',
  isOnline = true,
  error = null,
  showCountdown = false,
  paused = false,
  onPauseToggle,
  refreshCount = 0,
  averageRefreshTime,
  nextRefreshIn,
  connectionQuality = 'excellent',
}: DataRefreshIndicatorProps) {
  const [countdown, setCountdown] = useState(nextRefreshIn || autoRefreshInterval || 0);
  const timeAgo = lastUpdated
    ? formatDistanceToNow(lastUpdated, { addSuffix: true, locale: ptBR })
    : 'Nunca';

  useEffect(() => {
    if (!showCountdown || !autoRefreshInterval || paused || isRefreshing) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCountdown(nextRefreshIn || autoRefreshInterval);
    const interval = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : autoRefreshInterval));
    }, 1000);
    return () => clearInterval(interval);
  }, [autoRefreshInterval, showCountdown, paused, isRefreshing, nextRefreshIn]);

  const qualityConfig = connectionQualityConfig[connectionQuality];

  if (variant === 'minimal')
    return (
      <MinimalVariant
        error={error}
        isRefreshing={isRefreshing}
        qualityConfig={qualityConfig}
        timeAgo={timeAgo}
        className={className}
      />
    );
  if (variant === 'inline')
    return (
      <InlineVariant
        error={error}
        isRefreshing={isRefreshing}
        onRefresh={onRefresh}
        timeAgo={timeAgo}
        autoRefreshInterval={autoRefreshInterval}
        className={className}
      />
    );
  if (variant === 'compact')
    return (
      <CompactVariant
        error={error}
        isRefreshing={isRefreshing}
        onRefresh={onRefresh}
        timeAgo={timeAgo}
        showCountdown={showCountdown}
        autoRefreshInterval={autoRefreshInterval}
        countdown={countdown}
        paused={paused}
        onPauseToggle={onPauseToggle}
        className={className}
      />
    );
  if (variant === 'floating')
    return (
      <FloatingVariant
        error={error}
        isRefreshing={isRefreshing}
        isOnline={isOnline}
        onRefresh={onRefresh}
        timeAgo={timeAgo}
        qualityConfig={qualityConfig}
        connectionQuality={connectionQuality}
        showCountdown={showCountdown}
        autoRefreshInterval={autoRefreshInterval}
        countdown={countdown}
        paused={paused}
        onPauseToggle={onPauseToggle}
        refreshCount={refreshCount}
        className={className}
      />
    );

  // Full variant
  return (
    <FullVariant
      error={error}
      isRefreshing={isRefreshing}
      isOnline={isOnline}
      onRefresh={onRefresh}
      timeAgo={timeAgo}
      qualityConfig={qualityConfig}
      connectionQuality={connectionQuality}
      showCountdown={showCountdown}
      autoRefreshInterval={autoRefreshInterval}
      countdown={countdown}
      paused={paused}
      onPauseToggle={onPauseToggle}
      refreshCount={refreshCount}
      averageRefreshTime={averageRefreshTime}
      className={className}
    />
  );
}