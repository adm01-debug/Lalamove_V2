import { Switch } from "@/components/ui/switch";
import { Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AlertConfiguration } from "@/hooks/useAlertConfigurations";

interface EscalationToggleProps {
  config: AlertConfiguration;
  disabled: boolean;
  onToggle: () => void;
}

export function EscalationToggle({ config, disabled, onToggle }: EscalationToggleProps) {
  return (
        <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl border-2 border-transparent bg-secondary/50">
          <div className="flex items-start gap-2">
            <Zap aria-hidden="true"
              className={cn(
                'w-4 h-4 mt-0.5 shrink-0',
                config.escalation_enabled ? 'text-warning' : 'text-muted-foreground',
              )}
            />
            <div>
              <p className="text-sm font-medium">Escalonar se ninguém reconhecer</p>
              <p className="text-xs text-muted-foreground">
                Reenvia o alerta{' '}
                {config.escalation_after_seconds > 0
                  ? `após ${Math.round(config.escalation_after_seconds / 60)} min`
                  : 'sem espera'}{' '}
                sem abrir novo alerta.
              </p>
            </div>
          </div>
          <Switch
            aria-label="Escalonar se ninguém reconhecer"
            checked={config.escalation_enabled}
            onCheckedChange={onToggle}
            disabled={disabled}
          />
        </div>
  );
}
