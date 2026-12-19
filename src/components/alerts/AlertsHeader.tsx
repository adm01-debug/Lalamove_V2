import { motion } from 'framer-motion';
import { Bell, CheckCheck, Loader2, Settings, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DataRefreshIndicator } from '@/components/ui/data-refresh-indicator';
import { NotificationPreferences } from '@/components/notifications/NotificationPreferences';

interface AlertsHeaderProps {
  lastUpdated: Date | null;
  isFetching: boolean;
  onRefresh: () => void;
  onMarkAllRead: () => void;
  unreadCount: number;
  isMarkingAllRead: boolean;
}

/** Cabeçalho da Central de Alertas: identidade, atualização e ações globais. */
export function AlertsHeader({
  lastUpdated,
  isFetching,
  onRefresh,
  onMarkAllRead,
  unreadCount,
  isMarkingAllRead,
}: AlertsHeaderProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-center gap-3 sm:gap-4">
        <div className="relative">
          <div className="absolute inset-0 bg-gradient-to-br from-primary to-accent rounded-xl blur-xl opacity-50 animate-pulse" />
          <div className="relative w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-lg shadow-primary/25">
            <Bell aria-hidden="true" className="w-5 h-5 sm:w-6 sm:h-6 text-primary-foreground" />
          </div>
        </div>
        <div>
          <h2 className="text-lg sm:text-xl md:text-2xl font-bold">
            <span className="gradient-text">Central de Alertas</span>
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground hidden sm:flex items-center gap-1.5">
            <Sparkles aria-hidden="true" className="w-3 h-3 text-accent" />
            Monitore eventos críticos em tempo real
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <DataRefreshIndicator
          lastUpdated={lastUpdated}
          isRefreshing={isFetching}
          onRefresh={onRefresh}
          variant="minimal"
        />
        <Button
          variant="outline"
          size="sm"
          onClick={onMarkAllRead}
          disabled={unreadCount === 0 || isMarkingAllRead}
          className="bg-background/50 backdrop-blur-sm"
        >
          {isMarkingAllRead ? (
            <Loader2 aria-hidden="true" className="w-4 h-4 sm:mr-2 animate-spin" />
          ) : (
            <CheckCheck aria-hidden="true" className="w-4 h-4 sm:mr-2" />
          )}
          <span className="hidden sm:inline">Marcar todos</span>
        </Button>
        <NotificationPreferences
          trigger={
            <Button variant="outline" size="sm" className="bg-background/50 backdrop-blur-sm">
              <Settings aria-hidden="true" className="w-4 h-4 sm:mr-2" />
              <span className="hidden sm:inline">Configurar</span>
            </Button>
          }
        />
      </div>
    </motion.div>
  );
}
