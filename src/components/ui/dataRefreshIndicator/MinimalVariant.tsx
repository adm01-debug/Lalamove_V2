import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import {
  RefreshCw,
  AlertTriangle,
} from "lucide-react";

export function MinimalVariant({
  error,
  isRefreshing,
  qualityConfig,
  timeAgo,
  className,
}: {
  error?: string | null;
  isRefreshing: boolean;
  qualityConfig: { bg: string };
  timeAgo: string;
  className?: string;
}) {
  return (
    <motion.div
      className={cn('flex items-center gap-1.5', className)}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <AnimatePresence mode="wait">
        {error ? (
          <motion.div key="error" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
            <AlertTriangle aria-hidden="true" className="w-3 h-3 text-destructive" />
          </motion.div>
        ) : isRefreshing ? (
          <motion.div
            key="refreshing"
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          >
            <RefreshCw aria-hidden="true" className="w-3 h-3 text-primary" />
          </motion.div>
        ) : (
          <motion.div
            key="ok"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className={cn('w-2 h-2 rounded-full', qualityConfig.bg)}
          />
        )}
      </AnimatePresence>
      <span className="text-xs text-muted-foreground">
        {error ? 'Erro' : isRefreshing ? 'Atualizando...' : timeAgo}
      </span>
    </motion.div>
  );
}
