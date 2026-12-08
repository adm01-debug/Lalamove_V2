import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import {
  RefreshCw,
  Check,
  WifiOff,
  AlertTriangle,
} from "lucide-react";

export function SyncStatusBadge({
  status,
  className,
}: {
  status: 'synced' | 'syncing' | 'error' | 'offline';
  className?: string;
}) {
  const config = {
    synced: { icon: Check, label: 'Sincronizado', color: 'text-success bg-success/10' },
    syncing: { icon: RefreshCw, label: 'Sincronizando', color: 'text-info bg-info/10' },
    error: { icon: AlertTriangle, label: 'Erro', color: 'text-destructive bg-destructive/10' },
    offline: { icon: WifiOff, label: 'Offline', color: 'text-muted-foreground bg-muted' },
  };
  const { icon: Icon, label, color } = config[status];
  return (
    <motion.div
      className={cn(
        'inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium',
        color,
        className,
      )}
      initial={{ scale: 0.9, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
    >
      <Icon className={cn('w-3 h-3', status === 'syncing' && 'animate-spin')} />
      {label}
    </motion.div>
  );
}
