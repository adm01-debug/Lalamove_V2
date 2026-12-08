import { Label } from "@/components/ui/label";

interface TemplatePreviewProps {
  template: string;
}

export function TemplatePreview({ template }: TemplatePreviewProps) {
  if (!template) return null;

  return (
    <div className="space-y-2">
      <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
        Template da Mensagem
      </Label>
      <div className="p-3 rounded-xl bg-secondary/50 border border-border/50 text-sm text-muted-foreground font-mono backdrop-blur-sm">
        {template.length > 150 ? template.substring(0, 150) + '...' : template}
      </div>
    </div>
  );
}