import { cn } from "@/lib/utils";
import { motion } from "framer-motion";

export function LiveIndicator({
  className,
  variant = 'default',
  label = 'Ao vivo',
  showLabel = true,
}: {
  className?: string;
  variant?: 'default' | 'recording' | 'streaming';
  label?: string;
  showLabel?: boolean;
}) {
  const variantStyles = {
    default: 'bg-success',
    recording: 'bg-destructive',
    streaming: 'bg-info',
  };
  const variantTextStyles = {
    default: 'text-success',
    recording: 'text-destructive',
    streaming: 'text-info',
  };
  return (
    <motion.div
      className={cn('flex items-center gap-2', className)}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <span className="relative flex h-3 w-3">
        <motion.span
          className={cn(
            'absolute inline-flex h-full w-full rounded-full opacity-75',
            variantStyles[variant],
          )}
          animate={{ scale: [1, 1.5, 1], opacity: [0.75, 0, 0.75] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
        />
        <span className={cn('relative inline-flex rounded-full h-3 w-3', variantStyles[variant])} />
      </span>
      {showLabel && (
        <span className={cn('text-xs font-medium', variantTextStyles[variant])}>{label}</span>
      )}
    </motion.div>
  );
}

// Sync status badge
