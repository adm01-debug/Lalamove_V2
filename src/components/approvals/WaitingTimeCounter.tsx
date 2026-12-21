import { useState, useEffect } from 'react';
import { getUrgencyLevel, type UrgencyLevel } from '@/lib/urgency';
import { Clock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getElapsedTime, formatElapsedTimeDetailed } from '@/utils/timeUtils';

interface WaitingTimeCounterProps {
  requestedAt: Date;
  className?: string;
}

export function WaitingTimeCounter({ requestedAt, className }: WaitingTimeCounterProps) {
  const [elapsed, setElapsed] = useState(() => getElapsedTime(requestedAt));

  useEffect(() => {
    const interval = setInterval(() => {
      setElapsed(getElapsedTime(requestedAt));
    }, 1000);

    return () => clearInterval(interval);
  }, [requestedAt]);

  const urgencyClass = getUrgencyClass(elapsed.totalMinutes);

  return (
    <div className={cn(
      "flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium",
      urgencyClass,
      className
    )}>
      <Clock aria-hidden="true" className="w-4 h-4" />
      <span>Aguardando há {formatElapsedTimeDetailed(elapsed)}</span>
    </div>
  );
}

// Mesmas faixas do UrgencyIndicator (src/lib/urgency.ts): se a espera é
// "urgente" no indicador, ela não pode continuar parecendo "atenção" aqui.
const URGENCY_CLASSES: Record<UrgencyLevel, string> = {
  normal: 'bg-muted text-muted-foreground',
  attention: 'bg-warning/20 text-warning',
  urgent: 'bg-info/20 text-info',
  critical: 'bg-destructive/20 text-destructive animate-pulse',
};

function getUrgencyClass(totalMinutes: number): string {
  return URGENCY_CLASSES[getUrgencyLevel(totalMinutes)];
}
