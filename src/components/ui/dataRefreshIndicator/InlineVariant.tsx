import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import {
  RefreshCw,
  AlertTriangle,
} from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "../tooltip";

export function InlineVariant({
  error,
  isRefreshing,
  onRefresh,
  timeAgo,
  autoRefreshInterval,
  className,
}: {
  error?: string | null;
  isRefreshing: boolean;
  onRefresh?: () => void;
  timeAgo: string;
  autoRefreshInterval?: number;
  className?: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <motion.button
          className={cn(
            'inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors',
            error && 'text-destructive',
            className,
          )}
          onClick={onRefresh}
          disabled={isRefreshing}
          whileTap={{ scale: 0.95 }}
        >
          <AnimatePresence mode="wait">
            {isRefreshing ? (
              <motion.div
                key="spin"
                animate={{ rotate: 360 }}
                transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
              >
                <RefreshCw aria-hidden="true" className="w-3 h-3" />
              </motion.div>
            ) : (
              <motion.div
                key="static"
                initial={{ rotate: -180, opacity: 0 }}
                animate={{ rotate: 0, opacity: 1 }}
              >
                {error ? <AlertTriangle aria-hidden="true" className="w-3 h-3" /> : <RefreshCw aria-hidden="true" className="w-3 h-3" />}
              </motion.div>
            )}
          </AnimatePresence>
          <span>{isRefreshing ? '...' : timeAgo}</span>
        </motion.button>
      </TooltipTrigger>
      <TooltipContent>
        <p>{error || `Última atualização: ${timeAgo}`}</p>
        {autoRefreshInterval && (
          <p className="text-muted-foreground">Auto-refresh: {autoRefreshInterval}s</p>
        )}
      </TooltipContent>
    </Tooltip>
  );
}
