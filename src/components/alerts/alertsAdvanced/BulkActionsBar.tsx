import { motion } from 'framer-motion';
import { CheckCheck, Trash2, Archive, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
interface BulkActionsBarProps {
  selectedCount: number;
  totalCount: number;
  onSelectAll: () => void;
  onDeselectAll: () => void;
  onMarkAsRead: () => void;
  onDismiss: () => void;
  onArchive: () => void;
  isAllSelected: boolean;
}

export function BulkActionsBar({
  selectedCount,
  totalCount,
  onSelectAll,
  onDeselectAll,
  onMarkAsRead,
  onDismiss,
  onArchive,
  isAllSelected,
}: BulkActionsBarProps) {
  if (selectedCount === 0) return null;
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50"
    >
      <Card className="shadow-2xl border-primary/30 bg-card/95 backdrop-blur-xl">
        <CardContent className="p-3 flex items-center gap-3">
          <div className="flex items-center gap-2 pr-3 border-r border-border">
            <Checkbox
              checked={isAllSelected}
              onCheckedChange={(checked) => (checked ? onSelectAll() : onDeselectAll())}
            />
            <span className="text-sm font-medium whitespace-nowrap">
              {selectedCount} de {totalCount}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" onClick={onMarkAsRead} className="h-8 px-3 text-xs">
              <CheckCheck aria-hidden="true" className="w-3.5 h-3.5 mr-1.5" />
              Marcar lido
            </Button>
            <Button variant="ghost" size="sm" onClick={onArchive} className="h-8 px-3 text-xs">
              <Archive aria-hidden="true" className="w-3.5 h-3.5 mr-1.5" />
              Arquivar
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={onDismiss}
              className="h-8 px-3 text-xs text-destructive hover:text-destructive hover:bg-destructive/10"
            >
              <Trash2 aria-hidden="true" className="w-3.5 h-3.5 mr-1.5" />
              Dispensar
            </Button>
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Limpar seleção"
            onClick={onDeselectAll}
            className="h-8 w-8 ml-2"
          >
            <X aria-hidden="true" className="w-4 h-4" />
          </Button>
        </CardContent>
      </Card>
    </motion.div>
  );
}
