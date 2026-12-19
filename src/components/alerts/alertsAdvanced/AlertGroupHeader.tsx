import { motion } from 'framer-motion';
import { ChevronDown, AlertCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { CollapsibleTrigger } from '@/components/ui/collapsible';
import { cn } from '@/lib/utils';
import { type GroupedAlerts } from '@/hooks/useAlertGrouping';
interface AlertGroupHeaderProps {
  group: GroupedAlerts;
  isOpen: boolean;
  onToggle: () => void;
  selectedCount: number;
  onSelectAll: () => void;
}

export function AlertGroupHeader({
  group,
  isOpen,
  onToggle,
  selectedCount,
}: AlertGroupHeaderProps) {
  const Icon = group.icon || AlertCircle;
  const hasUnread = group.alerts.some((a) => !a.isRead);
  return (
    <CollapsibleTrigger asChild>
      <motion.button
        whileTap={{ scale: 0.99 }}
        onClick={onToggle}
        className={cn(
          'w-full flex items-center justify-between p-3 rounded-lg border transition-all hover:bg-secondary/30',
          group.bgColor,
          hasUnread ? 'border-l-4' : '',
          group.key === 'CRITICAL'
            ? 'border-l-destructive'
            : group.key === 'WARNING'
              ? 'border-l-warning'
              : 'border-l-info',
        )}
      >
        <div className="flex items-center gap-3">
          <div className={cn('p-2 rounded-lg', group.bgColor)}>
            <Icon className={cn('w-4 h-4', group.color)} />
          </div>
          <div className="text-left">
            <span className="font-semibold text-sm">{group.label}</span>
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="text-xs h-4">
                {group.count} alerta{group.count !== 1 ? 's' : ''}
              </Badge>
              {hasUnread && <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {selectedCount > 0 && (
            <Badge variant="outline" className="text-xs">
              {selectedCount} selecionado{selectedCount !== 1 ? 's' : ''}
            </Badge>
          )}
          <motion.div animate={{ rotate: isOpen ? 180 : 0 }} transition={{ duration: 0.2 }}>
            <ChevronDown aria-hidden="true" className="w-4 h-4 text-muted-foreground" />
          </motion.div>
        </div>
      </motion.button>
    </CollapsibleTrigger>
  );
}
