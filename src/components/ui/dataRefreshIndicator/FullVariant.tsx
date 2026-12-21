import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import {
  RefreshCw,
  Clock,
  Wifi,
  WifiOff,
  AlertTriangle,
  Pause,
  Play,
  Settings,
  Zap,
  Timer,
  TrendingUp,
} from "lucide-react";
import { Button } from "../button";
import { Badge } from "../badge";
import { Progress } from "../progress";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "../dropdown-menu";

export function FullVariant({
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
  averageRefreshTime,
  className,
}: {
  error?: string | null;
  isRefreshing: boolean;
  isOnline: boolean;
  onRefresh?: () => void;
  timeAgo: string;
  qualityConfig: { color: string; bg: string; label: string };
  connectionQuality: string;
  showCountdown?: boolean;
  autoRefreshInterval?: number;
  countdown: number;
  paused?: boolean;
  onPauseToggle?: () => void;
  refreshCount: number;
  averageRefreshTime?: number;
  className?: string;
}) {
  return (
    <motion.div
      className={cn(
        'flex items-center justify-between p-4 rounded-xl bg-card/50 border border-border/50 backdrop-blur-sm',
        error && 'border-destructive/30 bg-destructive/5',
        className,
      )}
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <div className="flex items-center gap-4">
        <div className="relative">
          <div
            className={cn(
              'flex items-center justify-center w-12 h-12 rounded-xl',
              error ? 'bg-destructive/10' : isOnline ? 'bg-muted' : 'bg-destructive/10',
            )}
          >
            {error ? (
              <AlertTriangle aria-hidden="true" className="w-6 h-6 text-destructive" />
            ) : isOnline ? (
              <Wifi aria-hidden="true" className={cn('w-6 h-6', qualityConfig.color)} />
            ) : (
              <WifiOff aria-hidden="true" className="w-6 h-6 text-destructive" />
            )}
          </div>
          <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 flex gap-0.5">
            {[1, 2, 3].map((level) => (
              <div
                key={level}
                className={cn(
                  'w-1.5 h-1.5 rounded-full',
                  level <=
                    (connectionQuality === 'excellent' ? 3 : connectionQuality === 'good' ? 2 : 1)
                    ? qualityConfig.bg
                    : 'bg-muted',
                )}
              />
            ))}
          </div>
        </div>
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">
              {error ? 'Falha na sincronização' : isOnline ? 'Conectado' : 'Modo offline'}
            </span>
            {paused && (
              <Badge variant="secondary" className="text-xs">
                <Pause aria-hidden="true" className="w-2.5 h-2.5 mr-1" />
                Pausado
              </Badge>
            )}
            {isRefreshing && (
              <motion.div
                className="flex items-center gap-1 text-xs text-primary"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                >
                  <RefreshCw aria-hidden="true" className="w-3 h-3" />
                </motion.div>
                Sincronizando...
              </motion.div>
            )}
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <div className="flex items-center gap-1">
              <Clock aria-hidden="true" className="w-3 h-3" />
              <span>Atualizado {timeAgo}</span>
            </div>
            {autoRefreshInterval && (
              <div className="flex items-center gap-1">
                <Timer aria-hidden="true" className="w-3 h-3" />
                <span>A cada {autoRefreshInterval}s</span>
              </div>
            )}
            {averageRefreshTime && (
              <div className="flex items-center gap-1">
                <Zap aria-hidden="true" className="w-3 h-3" />
                <span>~{averageRefreshTime}ms</span>
              </div>
            )}
            {refreshCount > 0 && (
              <div className="flex items-center gap-1">
                <TrendingUp aria-hidden="true" className="w-3 h-3" />
                <span>{refreshCount} syncs</span>
              </div>
            )}
          </div>
          {error && <p className="text-xs text-destructive mt-1">{error}</p>}
          {showCountdown && autoRefreshInterval && !paused && !isRefreshing && (
            <div className="flex items-center gap-2 mt-2">
              <Progress
                value={((autoRefreshInterval - countdown) / autoRefreshInterval) * 100}
                className="h-1.5 flex-1 max-w-32"
              />
              <span className="text-xs text-muted-foreground tabular-nums">{countdown}s</span>
            </div>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2">
        {onPauseToggle && (
          <Button variant="ghost" size="sm" onClick={onPauseToggle} className="gap-1.5">
            {paused ? <Play aria-hidden="true" className="w-4 h-4" /> : <Pause aria-hidden="true" className="w-4 h-4" />}
            {paused ? 'Retomar' : 'Pausar'}
          </Button>
        )}
        {onRefresh && (
          <Button
            variant={error ? 'destructive' : 'outline'}
            size="sm"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="gap-2"
          >
            <RefreshCw aria-hidden="true" className={cn('w-4 h-4', isRefreshing && 'animate-spin')} />
            {isRefreshing ? 'Atualizando...' : error ? 'Tentar novamente' : 'Atualizar'}
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Configurações de atualização"
              className="h-8 w-8"
            >
              <Settings aria-hidden="true" className="w-4 h-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>Configurações de sync</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem>
              <Timer aria-hidden="true" className="w-4 h-4 mr-2" />
              Intervalo: {autoRefreshInterval || 30}s
            </DropdownMenuItem>
            <DropdownMenuItem>
              <Wifi aria-hidden="true" className="w-4 h-4 mr-2" />
              Qualidade: {qualityConfig.label}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </motion.div>
  );
}

// Live indicator pulsante
