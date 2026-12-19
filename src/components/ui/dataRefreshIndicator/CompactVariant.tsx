import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import {
  RefreshCw,
  Check,
  AlertTriangle,
  Pause,
  Play,
} from "lucide-react";
import { Badge } from "../badge";

export function CompactVariant({
  error,
  isRefreshing,
  onRefresh,
  timeAgo,
  showCountdown,
  autoRefreshInterval,
  countdown,
  paused,
  onPauseToggle,
  className,
}: {
  error?: string | null;
  isRefreshing: boolean;
  onRefresh?: () => void;
  timeAgo: string;
  showCountdown?: boolean;
  autoRefreshInterval?: number;
  countdown: number;
  paused?: boolean;
  onPauseToggle?: () => void;
  className?: string;
}) {
  return (
    <motion.div
      className={cn(
        'inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-muted/50 border border-border/50 backdrop-blur-sm',
        error && 'border-destructive/50 bg-destructive/10',
        className,
      )}
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
    >
      <AnimatePresence mode="wait">
        {error ? (
          <motion.div key="error" initial={{ scale: 0 }} animate={{ scale: 1 }}>
            <AlertTriangle aria-hidden="true" className="w-3.5 h-3.5 text-destructive" />
          </motion.div>
        ) : isRefreshing ? (
          <motion.div
            key="refreshing"
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          >
            <RefreshCw aria-hidden="true" className="w-3.5 h-3.5 text-primary" />
          </motion.div>
        ) : (
          <motion.div key="done" initial={{ scale: 0 }} animate={{ scale: 1 }}>
            <Check aria-hidden="true" className="w-3.5 h-3.5 text-emerald-500" />
          </motion.div>
        )}
      </AnimatePresence>
      <span className="text-xs text-muted-foreground">
        {error
          ? 'Erro na sincronização'
          : isRefreshing
            ? 'Atualizando...'
            : `Atualizado ${timeAgo}`}
      </span>
      {showCountdown && autoRefreshInterval && !isRefreshing && !paused && (
        <Badge variant="outline" className="text-xs px-1.5 py-0 h-4">
          {countdown}s
        </Badge>
      )}
      {onPauseToggle && (
        <button
          onClick={onPauseToggle}
          className="p-1 -mr-1 rounded-full hover:bg-muted transition-colors"
          aria-label={paused ? 'Retomar' : 'Pausar'}
        >
          {paused ? (
            <Play aria-hidden="true" className="w-3 h-3 text-muted-foreground" />
          ) : (
            <Pause aria-hidden="true" className="w-3 h-3 text-muted-foreground" />
          )}
        </button>
      )}
      {onRefresh && !isRefreshing && (
        <button
          onClick={onRefresh}
          className="p-1 -mr-1 rounded-full hover:bg-muted transition-colors"
          aria-label="Atualizar dados"
        >
          <RefreshCw aria-hidden="true" className="w-3 h-3 text-muted-foreground hover:text-foreground" />
        </button>
      )}
    </motion.div>
  );
}
