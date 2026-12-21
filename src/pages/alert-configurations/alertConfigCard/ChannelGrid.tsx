import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Loader2, Send } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TestNotificationChannel } from "@/hooks/useTestNotification";
import { channelIcons, channelLabels } from "./constantes";

export type AlertChannel = { key: string; enabled: boolean | null; recipients?: string[] | null };

interface ChannelGridProps {
  channels: AlertChannel[];
  testMutation: { isPending: boolean; variables?: { channel: string } | undefined };
  updatePending: boolean;
  onToggleChannel: (channel: string, currentValue: boolean | null) => void;
  onTestChannel: (channelKey: TestNotificationChannel) => void;
}

export function ChannelGrid({
  channels,
  testMutation,
  updatePending,
  onToggleChannel,
  onTestChannel,
}: ChannelGridProps) {
  return (
        <div className="space-y-3">
          <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Canais de Notificação
          </Label>
          <div className="grid grid-cols-2 md:grid-cols-7 gap-2">
            <TooltipProvider>
              {channels.map((channel) => {
                const Icon = channelIcons[channel.key as keyof typeof channelIcons];
                const isTestingThis =
                  testMutation.isPending && testMutation.variables?.channel === channel.key;
                return (
                  <div
                    key={channel.key}
                    className={cn(
                      'flex items-center gap-1.5 p-2.5 rounded-xl border-2 transition-all duration-200',
                      channel.enabled
                        ? 'bg-primary/10 border-primary/30 shadow-sm'
                        : 'bg-secondary/50 border-transparent hover:border-border',
                    )}
                  >
                    <Switch
                      checked={channel.enabled || false}
                      onCheckedChange={() => onToggleChannel(channel.key, channel.enabled)}
                      disabled={updatePending}
                      className="scale-75"
                    />
                    <Icon
                      className={cn(
                        'w-4 h-4 shrink-0 transition-colors',
                        channel.enabled ? 'text-primary' : 'text-muted-foreground',
                      )}
                    />
                    <span
                      className={cn(
                        'text-xs font-medium flex-1 transition-colors',
                        channel.enabled ? 'text-foreground' : 'text-muted-foreground',
                      )}
                    >
                      {channelLabels[channel.key as keyof typeof channelLabels]}
                    </span>
                    {channel.enabled && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button aria-label="Testar canal de notificação"
                            variant="ghost"
                            size="icon-sm"
                            className="h-6 w-6 shrink-0"
                            onClick={() =>
                              onTestChannel(channel.key as TestNotificationChannel)
                            }
                            disabled={testMutation.isPending}
                          >
                            {isTestingThis ? (
                              <Loader2 aria-hidden="true" className="w-3 h-3 animate-spin" />
                            ) : (
                              <Send aria-hidden="true" className="w-3 h-3" />
                            )}
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>Testar {channelLabels[channel.key as keyof typeof channelLabels]}</p>
                        </TooltipContent>
                      </Tooltip>
                    )}
                  </div>
                );
              })}
            </TooltipProvider>
          </div>
        </div>
  );
}
