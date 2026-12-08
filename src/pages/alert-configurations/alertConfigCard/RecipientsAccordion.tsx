import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { channelLabels } from "./constantes";
import type { AlertChannel } from "./ChannelGrid";

interface RecipientsAccordionProps {
  channels: AlertChannel[];
}

export function RecipientsAccordion({ channels }: RecipientsAccordionProps) {
  if (channels.length === 0) return null;

  return (
    <Accordion type="single" collapsible className="w-full">
      <AccordionItem value="recipients" className="border-none">
        <AccordionTrigger className="text-sm text-muted-foreground hover:no-underline py-2">
          Ver destinatários configurados ({channels.length} canal(is) ativo(s))
        </AccordionTrigger>
        <AccordionContent>
          <div className="space-y-2 pt-2">
            {channels.map((channel) => (
              <div key={channel.key} className="flex items-start gap-2 text-sm">
                <span className="font-medium min-w-[80px]">
                  {channelLabels[channel.key as keyof typeof channelLabels]}:
                </span>
                <span className="text-muted-foreground">
                  {channel.recipients?.join(', ') || 'Não configurado'}
                </span>
              </div>
            ))}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}