import { toast } from 'sonner';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  smsSegments,
  renderPreview,
  useSaveTemplateVersion,
  type MessageTemplateRow,
} from '@/hooks/useMessaging';
import { PREVIEW_VALUES } from './formatadores';

export function TemplateDialog({
  template,
  onClose,
}: {
  template: MessageTemplateRow | null;
  onClose: () => void;
}) {
  const save = useSaveTemplateVersion();
  const [bodyDraft, setBodyDraft] = useState<string | null>(null);
  const body = bodyDraft ?? template?.body ?? '';

  const preview = useMemo(() => renderPreview(body, PREVIEW_VALUES), [body]);
  const segments = smsSegments(body);
  const overLimit = template?.channel === 'sms' && (template.max_length ?? 160) < body.length;

  const submit = () => {
    if (!template) return;
    if (!body.trim()) {
      toast.error('Texto vazio');
      return;
    }
    save.mutate(
      { template, body },
      {
        onSuccess: (created) => {
          toast.success(`Versão v${created.version} publicada`);
          onClose();
        },
        onError: (error) => toast.error(`Falha: ${(error as Error).message}`),
      },
    );
  };

  return (
    <Dialog open onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {template ? `${template.event} · ${template.channel} · v${template.version}` : ''}
          </DialogTitle>
          <DialogDescription>
            Variáveis disponíveis: {(template?.variables ?? []).join(', ') || 'nenhuma'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <Textarea
            value={body}
            onChange={(event) => setBodyDraft(event.target.value)}
            rows={8}
            aria-label="Texto do template"
          />
          <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
            <span>{body.length} caracteres</span>
            <span>{segments} segmento(s) SMS</span>
            {overLimit ? (
              <span className="text-destructive">
                Acima do limite de {template?.max_length} caracteres
              </span>
            ) : null}
          </div>
          <div className="rounded-lg border bg-muted/40 p-3 text-sm">
            <p className="mb-1 text-xs uppercase text-muted-foreground">Prévia</p>
            <p className="whitespace-pre-wrap">{preview}</p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={submit} disabled={save.isPending || overLimit}>
            {save.isPending ? 'Publicando…' : 'Publicar nova versão'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
