import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Copy, Loader2, RefreshCw, Webhook } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { usePermissions } from '@/hooks/usePermissions';
import { supabase } from '@/integrations/supabase/client';
import { mensagemDeErro } from '@/lib/edge-error';
import { urlWebhookLalamove } from '@/lib/lalamoveWebhookUrl';
import { qk } from '@/lib/queryKeys';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface WebhookConfigRow {
  id: string;
  environment: string;
  url: string;
  is_active: boolean;
  registered_at: string;
  notes: string | null;
}

interface RespostaWebhook {
  delivered?: boolean;
  webhookStatus?: number;
  webhookResponse?: string;
  eventType?: string;
}

/**
 * Item 697 (AI-5.4): tela de configuracao do webhook da Lalamove.
 * - mostra a URL ativa registrada na Lalamove (tabela lalamove_webhook_config);
 * - permite registrar/atualizar a URL (acao set-webhook, so admin);
 * - roda o autoteste de assinatura (acao webhook-selftest, so admin), que
 *   entrega um evento assinado com orderId de teste no proprio webhook.
 */
export function WebhookConfigPanel() {
  const { isAdmin, isLoading: permissoesCarregando } = usePermissions();
  const admin = isAdmin();
  const queryClient = useQueryClient();
  const [url, setUrl] = useState(urlWebhookLalamove);

  const { data: config, isLoading, error, refetch } = useQuery({
    queryKey: qk.lalamoveWebhookConfig.all(),
    enabled: admin,
    queryFn: async () => {
      const { data, error: queryError } = await supabase
        .from('lalamove_webhook_config')
        .select('id, environment, url, is_active, registered_at, notes')
        .eq('is_active', true)
        .order('registered_at', { ascending: false })
        .limit(1);
      if (queryError) throw queryError;
      return (data?.[0] ?? null) as WebhookConfigRow | null;
    },
  });

  const registrar = useMutation({
    mutationFn: async (novaUrl: string) => {
      const { data, error: invokeError } = await supabase.functions.invoke('lalamove-api', {
        body: { action: 'set-webhook', url: novaUrl },
      });
      if (invokeError) throw invokeError;
      const resposta = data as { error?: unknown } | null;
      if (resposta?.error) {
        throw new Error(typeof resposta.error === 'string' ? resposta.error : 'A Lalamove recusou a URL');
      }
      return data;
    },
    onSuccess: async () => {
      toast.success('URL do webhook registrada na Lalamove');
      await queryClient.invalidateQueries({ queryKey: qk.lalamoveWebhookConfig.all() });
    },
    onError: async (err) => {
      toast.error('Falha ao registrar a URL do webhook', { description: await mensagemDeErro(err) });
    },
  });

  const autoteste = useMutation({
    mutationFn: async () => {
      const orderId = `E2E-SELFTEST-${Date.now()}`;
      const { data, error: invokeError } = await supabase.functions.invoke('lalamove-api', {
        body: { action: 'webhook-selftest', orderId },
      });
      if (invokeError) throw invokeError;
      const resposta = data as { data?: RespostaWebhook; error?: unknown } | null;
      if (resposta?.error) {
        throw new Error(typeof resposta.error === 'string' ? resposta.error : 'A Lalamove recusou o autoteste');
      }
      return resposta?.data ?? {};
    },
    onSuccess: (resultado) => {
      if (resultado.delivered) {
        toast.success(`Assinatura validada (HTTP ${resultado.webhookStatus ?? 200})`);
      } else {
        toast.error(`O webhook respondeu HTTP ${resultado.webhookStatus ?? '?'} no autoteste`);
      }
    },
    onError: async (err) => {
      toast.error('Falha no autoteste de assinatura', { description: await mensagemDeErro(err) });
    },
  });

  if (permissoesCarregando || !admin) return null;

  const copiarUrl = async () => {
    const alvo = config?.url || url;
    if (!alvo) return;
    try {
      await navigator.clipboard.writeText(alvo);
      toast.success('URL do webhook copiada');
    } catch {
      toast.error('Nao foi possivel copiar a URL');
    }
  };

  const urlParaRegistrar = url.trim();

  return (
    <Card className="glass-card p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <Webhook className="w-5 h-5 text-primary" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-foreground">Webhook da Lalamove</h3>
            <p className="text-xs text-muted-foreground">
              URL registrada na Lalamove e autoteste de assinatura
            </p>
          </div>
        </div>
        {isLoading ? (
          <Skeleton className="h-6 w-24" />
        ) : config ? (
          <Badge variant="success" className="gap-1">
            <CheckCircle2 className="w-3 h-3" aria-hidden="true" /> Ativo
          </Badge>
        ) : (
          <Badge variant="warning" className="gap-1">
            <AlertCircle className="w-3 h-3" aria-hidden="true" /> Sem registro ativo
          </Badge>
        )}
      </div>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          Nao foi possivel ler a configuracao do webhook: {error instanceof Error ? error.message : 'erro desconhecido'}
        </p>
      ) : isLoading ? (
        <Skeleton className="h-14 w-full" />
      ) : config ? (
        <div className="rounded-lg border border-border/50 bg-muted/20 p-3 space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">URL ativa ({config.environment})</p>
            <Button type="button" variant="ghost" size="sm" className="gap-1" onClick={() => void copiarUrl()}>
              <Copy className="w-3.5 h-3.5" aria-hidden="true" /> Copiar
            </Button>
          </div>
          <p className="text-sm font-mono break-all text-foreground">{config.url}</p>
          <p className="text-xs text-muted-foreground">
            Registrada em {format(new Date(config.registered_at), "dd/MM/yyyy 'as' HH:mm", { locale: ptBR })}
            {config.notes ? ` · ${config.notes}` : ''}
          </p>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Nenhuma URL ativa registrada. Cadastre a URL abaixo para a Lalamove enviar os eventos de pedido.
        </p>
      )}

      <div className="space-y-2">
        <label htmlFor="webhook-url-lalamove" className="text-sm font-medium text-foreground">
          URL do webhook ({typeof import.meta.env.VITE_SUPABASE_URL === 'string' && urlWebhookLalamove() ? 'padrao do ambiente' : 'endpoint /functions/v1/lalamove-webhook'})
        </label>
        <Input
          id="webhook-url-lalamove"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://SEU-PROJETO.supabase.co/functions/v1/lalamove-webhook"
          className="font-mono text-xs"
        />
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            onClick={() => registrar.mutate(urlParaRegistrar)}
            disabled={registrar.isPending || !/^https:\/\//.test(urlParaRegistrar)}
            className="gap-2"
          >
            {registrar.isPending ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Webhook className="w-4 h-4" aria-hidden="true" />}
            Registrar na Lalamove
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => autoteste.mutate()}
            disabled={autoteste.isPending}
            className="gap-2"
          >
            {autoteste.isPending ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="w-4 h-4" aria-hidden="true" />}
            Testar assinatura
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => void refetch()} className="gap-1">
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" /> Recarregar
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          O autoteste assina um evento ficticio (orderId E2E-SELFTEST-...) e entrega no proprio webhook; nao cria pedido pago.
        </p>
      </div>
    </Card>
  );
}
