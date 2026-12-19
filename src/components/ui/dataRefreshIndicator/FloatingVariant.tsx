import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import {
  RefreshCw,
  Clock,
  Wifi,
  WifiOff,
  Pause,
  Play,
} from "lucide-react";
import { Button } from "../button";
import { Progress } from "../progress";

export function FloatingVariant({
  error,
  isRefreshing,
  isOnline,
  onRefresh,
  timeAgo,
  qualityConfig,
  connectionQuality,
  showCountdown,
  autoRefreshInterval,
  countdown,
  paused,
  onPauseToggle,
  refreshCount,
  className,
}: {
  error?: string | null;
  isRefreshing: boolean;
  isOnline: boolean;
  onRefresh?: () => void;
  timeAgo: string;
  qualityConfig: { color: string; bg: string };
  connectionQuality: string;
  showCountdown?: boolean;
  autoRefreshInterval?: number;
  countdown: number;
  paused?: boolean;
  onPauseToggle?: () => void;
  refreshCount: number;
  className?: string;
}) {
  return (
    <motion.div
      className={cn(
        'fixed bottom-4 right-4 z-50 flex items-center gap-3 px-4 py-3 rounded-2xl bg-card/95 border border-border/50 backdrop-blur-md shadow-xl',
        error && 'border-destructive/50',
        className,
      )}
      initial={{ opacity: 0, y: 50, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 300, damping: 25 }}
    >
      <div className="flex flex-col items-center gap-1">
        <div
          className={cn(
            'w-10 h-10 rounded-xl flex items-center justify-center',
            isOnline ? 'bg-muted/50' : 'bg-destructive/10',
          )}
        >
          {isOnline ? (
            <Wifi aria-hidden="true" className={cn('w-5 h-5', qualityConfig.color)} />
          ) : (
            <WifiOff aria-hidden="true" className="w-5 h-5 text-destructive" />
          )}
        </div>
        <div className="flex gap-0.5">
          {[1, 2, 3, 4].map((level) => (
            <div
              key={level}
              className={cn(
                'w-1 rounded-full transition-all',
                level <=
                  (connectionQuality === 'excellent'
                    ? 4
                    : connectionQuality === 'good'
                      ? 3
                      : connectionQuality === 'fair'
                        ? 2
                        : 1)
                  ? qualityConfig.bg
                  : 'bg-muted',
              )}
              style={{ height: `${level * 3 + 2}px` }}
            />
          ))}
        </div>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">
            {error ? 'Erro de conexão' : isOnline ? 'Sincronizado' : 'Offline'}
          </span>
          {isRefreshing && (
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
            >
              <RefreshCw aria-hidden="true" className="w-3 h-3 text-primary" />
            </motion.div>
          )}
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Clock aria-hidden="true" className="w-3 h-3" />
          <span>{timeAgo}</span>
          {refreshCount > 0 && (
            <>
              <span>•</span>
              <span>{refreshCount} atualizações</span>
            </>
          )}
        </div>
        {showCountdown && autoRefreshInterval && !paused && (
          <div className="mt-2">
            <Progress
              value={((autoRefreshInterval - countdown) / autoRefreshInterval) * 100}
              className="h-1"
            />
          </div>
        )}
      </div>
      <div className="flex items-center gap-1">
        {onPauseToggle && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={paused ? 'Retomar atualização' : 'Pausar atualização'}
            onClick={onPauseToggle}
            className="h-8 w-8"
          >
            {paused ? <Play aria-hidden="true" className="w-4 h-4" /> : <Pause aria-hidden="true" className="w-4 h-4" />}
          </Button>
        )}
        {onRefresh && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Atualizar agora"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="h-8 w-8"
          >
            <RefreshCw aria-hidden="true" className={cn('w-4 h-4', isRefreshing && 'animate-spin')} />
          </Button>
        )}
      </div>
    </motion.div>
  );
}
