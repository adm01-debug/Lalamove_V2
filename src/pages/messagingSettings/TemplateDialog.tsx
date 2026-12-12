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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { usePedidosParaPrevia, useVariaveisDoPedido } from '@/hooks/useMessagingOrderVariables';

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

  const [pedidoPrevia, setPedidoPrevia] = useState<string>('');
  const pedidos = usePedidosParaPrevia();
  const variaveisDoPedido = useVariaveisDoPedido(pedidoPrevia || null);
  // Etapa 134: escolhido um pedido real, os valores dele vencem os de exemplo —
  // é a diferença entre "prévia bonita" e "o texto que o motorista vai ler".
  const valores = useMemo(() => {
    const mapa: Record<string, string> = { ...PREVIEW_VALUES };
    for (const [chave, valor] of Object.entries(variaveisDoPedido.data ?? {})) {
      mapa[chave] = String(valor);
    }
    return mapa;
  }, [variaveisDoPedido.data]);
  const preview = useMemo(() => renderPreview(body, valores), [body, valores]);
  const faltando = useMemo(
    () => (template?.variables ?? []).filter((nome) => valores[nome] === undefined),
    [template?.variables, valores],
  );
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
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">Prévia com dados de</span>
            <Select
              value={pedidoPrevia || 'exemplo'}
              onValueChange={(valor) => setPedidoPrevia(valor === 'exemplo' ? '' : valor)}
            >
              <SelectTrigger className="w-[280px] h-8 text-xs" aria-label="Pedido usado na prévia">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="exemplo">valores de exemplo</SelectItem>
                {(pedidos.data ?? []).map((pedido) => (
                  <SelectItem key={pedido.id} value={pedido.id}>
                    {`${pedido.lalamove_id ?? pedido.id.slice(0, 8)} — ${pedido.customer_name ?? 'sem cliente'}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {pedidoPrevia && variaveisDoPedido.isLoading ? (
              <span className="text-xs text-muted-foreground">carregando pedido…</span>
            ) : null}
          </div>

          {faltando.length > 0 ? (
            <p className="text-xs text-amber-500">
              Sem valor na prévia: {faltando.join(', ')} (o texto sai com o nome da variável no
              lugar).
            </p>
          ) : null}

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
