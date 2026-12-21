import { Activity, AlertTriangle, CheckCircle2, MessageSquare, Save, SendHorizonal } from 'lucide-react';
import { toast } from 'sonner';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { QueryState } from '@/components/ui/query-state';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  SMS_PROVIDERS,
  WHATSAPP_PROVIDERS,
  useChannelHealth,
  useMessagingSettings,
  useSendTestWhatsApp,
  useUpdateMessagingSettings,
} from '@/hooks/useMessaging';
import type { ChannelHealthStatus } from '@/hooks/useMessaging';
import { formatDateTime } from './formatadores';
import { toForm, type SettingsForm } from './providersForm';

const CHANNEL_LABELS = { whatsapp: 'WhatsApp', sms: 'SMS (fallback)' } as const;

const CHANNEL_STATUS_LABEL: Record<ChannelHealthStatus, string> = {
  ok: 'entregando',
  atencao: 'com falhas',
  instavel: 'sem entrega',
  sem_dados: 'sem dados',
};

const CHANNEL_VARIANT: Record<ChannelHealthStatus, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  ok: 'default',
  atencao: 'secondary',
  instavel: 'destructive',
  sem_dados: 'outline',
};

export function ProvidersTab() {
  const settings = useMessagingSettings();
  const channels = useChannelHealth();
  const update = useUpdateMessagingSettings();
  const send = useSendTestWhatsApp();
  const [draft, setDraft] = useState<SettingsForm | null>(null);
  const [testPhone, setTestPhone] = useState('');
  const [budgetError, setBudgetError] = useState<string | null>(null);

  if (settings.isLoading) return <QueryState isLoading />;
  if (settings.isError) {
    return <QueryState isError error={settings.error as Error} onRetry={() => settings.refetch()} />;
  }
  if (!settings.data) {
    return (
      <Card>
        <CardContent className="pt-6 text-sm text-muted-foreground">
          Linha de configuração ausente em messaging_settings.
        </CardContent>
      </Card>
    );
  }

  const row = settings.data;
  const form = draft ?? toForm(row);
  const dirty =
    form.whatsapp_provider !== (row.whatsapp_provider ?? 'off') ||
    form.sms_provider !== (row.sms_provider ?? 'none') ||
    Number(form.sms_fallback_after_min) !== row.sms_fallback_after_min ||
    Math.round(Number(form.budget_reais) * 100) !== row.monthly_budget_cents ||
    form.shadow_mode !== (row.shadow_mode !== false) ||
    form.pilot_mode !== (row.pilot_mode === true);

  const sendBlockers: string[] = [];
  if (form.whatsapp_provider === 'off') sendBlockers.push('Provider de WhatsApp desligado');
  if (Number(form.budget_reais) <= 0) sendBlockers.push('Teto mensal em R$ zerado');
  if (form.shadow_mode) sendBlockers.push('Modo sombra ligado (registra sem enviar)');

  const save = () => {
    const budget = Number(form.budget_reais.replace(',', '.'));
    if (!Number.isFinite(budget) || budget < 0) {
      setBudgetError('Teto mensal inválido');
      return;
    }
    setBudgetError(null);
    update.mutate(
      {
        whatsapp_provider: form.whatsapp_provider,
        sms_provider: form.sms_provider,
        sms_fallback_after_min: Math.max(0, Math.round(Number(form.sms_fallback_after_min) || 0)),
        monthly_budget_cents: Math.round(budget * 100),
        shadow_mode: form.shadow_mode,
        pilot_mode: form.pilot_mode,
      },
      {
        onSuccess: () => {
          setDraft(null);
          toast.success('Configuração salva');
        },
        onError: (error) => toast.error(`Falha ao salvar: ${(error as Error).message}`),
      },
    );
  };

  const sendTest = () => {
    const phone = testPhone.replace(/\D/g, '');
    if (phone.length < 10) {
      toast.error('Informe o telefone com DDD');
      return;
    }
    send.mutate(
      { phone },
      {
        onSuccess: (result) => {
          if (result.success) toast.success('Mensagem de teste enviada');
          else toast.error(result.message);
        },
        onError: (error) => toast.error(`Falha no teste: ${(error as Error).message}`),
      },
    );
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageSquare aria-hidden="true" className="h-5 w-5" /> Canal e limites
          </CardTitle>
          <CardDescription>
            Última alteração: {formatDateTime(row.updated_at)}
            {row.updated_by ? ` por ${row.updated_by.slice(0, 8)}` : ''}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="whatsapp-provider">Provider de WhatsApp</Label>
            <Select
              value={form.whatsapp_provider}
              onValueChange={(value) => setDraft({ ...form, whatsapp_provider: value })}
            >
              <SelectTrigger aria-label="Provider de WhatsApp" id="whatsapp-provider">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {WHATSAPP_PROVIDERS.map((provider) => (
                  <SelectItem key={provider} value={provider}>
                    {provider}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="sms-provider">Provider de SMS (fallback)</Label>
            <Select
              value={form.sms_provider}
              onValueChange={(value) => setDraft({ ...form, sms_provider: value })}
            >
              <SelectTrigger aria-label="Provider de SMS" id="sms-provider">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SMS_PROVIDERS.map((provider) => (
                  <SelectItem key={provider} value={provider}>
                    {provider}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="sms-fallback">Fallback para SMS após (min)</Label>
            <Input
              id="sms-fallback"
              type="number"
              min={0}
              value={form.sms_fallback_after_min}
              onChange={(event) => setDraft({ ...form, sms_fallback_after_min: event.target.value })}
            />
            <p className="text-xs text-muted-foreground">
              Usado quando a rota não define prazo próprio. 0 desliga o fallback.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="budget">Teto mensal (R$)</Label>
            <Input
              id="budget"
              type="number"
              min={0}
              step="0.01"
              value={form.budget_reais}
              onChange={(event) => {
                setDraft({ ...form, budget_reais: event.target.value });
                if (budgetError) setBudgetError(null);
              }}
              aria-invalid={Boolean(budgetError)}
              aria-describedby={budgetError ? 'budget-error' : 'budget-hint'}
            />
            <p id="budget-hint" className="text-xs text-muted-foreground">
              80% avisa, 100% bloqueia o envio (exceto cancelamento).
            </p>
            {budgetError && (
              <p id="budget-error" role="alert" className="text-xs text-destructive">
                {budgetError}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between rounded-lg border p-3">
            <div>
              <p className="text-sm font-medium">Modo sombra</p>
              <p className="text-xs text-muted-foreground">Registra no ledger sem enviar.</p>
            </div>
            <Switch
              checked={form.shadow_mode}
              onCheckedChange={(checked) => setDraft({ ...form, shadow_mode: checked })}
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border p-3">
            <div>
              <p className="text-sm font-medium">Modo piloto</p>
              <p className="text-xs text-muted-foreground">Restringe os eventos liberados.</p>
            </div>
            <Switch
              checked={form.pilot_mode}
              onCheckedChange={(checked) => setDraft({ ...form, pilot_mode: checked })}
            />
          </div>

          <div className="md:col-span-2 flex flex-wrap items-center gap-3">
            <Button onClick={save} disabled={!dirty || update.isPending}>
              <Save aria-hidden="true" className="mr-2 h-4 w-4" />
              {update.isPending ? 'Salvando…' : 'Salvar'}
            </Button>
            <Button variant="outline" onClick={() => setDraft(null)} disabled={!dirty}>
              Descartar
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity aria-hidden="true" className="h-5 w-5" /> Estado dos canais (24h)
          </CardTitle>
          <CardDescription>
            Sinal real: entregas e falhas registradas no ledger. Sem sonda externa no Zapp.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          {(Object.keys(CHANNEL_LABELS) as Array<keyof typeof CHANNEL_LABELS>).map((channel) => {
            const health = channels.data?.[channel];
            const label = CHANNEL_LABELS[channel];
            return (
              <div key={channel} className="rounded-lg border p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">{label}</p>
                  <Badge variant={health ? CHANNEL_VARIANT[health.status] : 'outline'}>
                    {health ? CHANNEL_STATUS_LABEL[health.status] : '...'}
                  </Badge>
                </div>
                {health ? (
                  <>
                    <p className="text-xs text-muted-foreground">
                      Entregues {health.delivered} · falhas {health.failed} · suppressed{' '}
                      {health.suppressed} · na fila {health.queued}
                    </p>
                    {health.lastFailureAt && (
                      <p className="text-xs text-destructive">
                        Última falha {formatDateTime(health.lastFailureAt)}
                        {health.lastErrorCode ? ` (${health.lastErrorCode})` : ''}
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-xs text-muted-foreground">Carregando estado do canal...</p>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {sendBlockers.length === 0 ? (
              <CheckCircle2 aria-hidden="true" className="h-5 w-5 text-emerald-600" />
            ) : (
              <AlertTriangle aria-hidden="true" className="h-5 w-5 text-amber-600" />
            )}
            Pré-requisitos para o envio real
          </CardTitle>
          <CardDescription>
            {sendBlockers.length === 0
              ? 'Configuração liberada: os avisos saem para o motorista sem operador.'
              : 'Enquanto houver bloqueio, as mensagens ficam registradas como suppressed.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="space-y-1 text-sm">
            {sendBlockers.length === 0 ? (
              <li className="text-emerald-700">Nenhum bloqueio de configuração.</li>
            ) : (
              sendBlockers.map((blocker) => (
                <li key={blocker} className="flex items-center gap-2 text-amber-700">
                  <AlertTriangle aria-hidden="true" className="h-4 w-4" /> {blocker}
                </li>
              ))
            )}
            <li className="text-muted-foreground">
              Secrets da edge (ZAPP_API_URL, ZAPP_API_KEY) não aparecem aqui: são configurados no
              painel do Supabase, nunca no front.
            </li>
          </ul>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <SendHorizonal aria-hidden="true" className="h-5 w-5" /> Teste de envio
          </CardTitle>
          <CardDescription>
            Manda uma mensagem real pelo mesmo canal que o motor usa (Zapp quando configurado,
            senão Evolution). Teste com o seu número antes de liberar o envio automático.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-2">
            <Label htmlFor="test-phone">Telefone de teste</Label>
            <Input
              id="test-phone"
              placeholder="(41) 99999-8888"
              value={testPhone}
              onChange={(event) => setTestPhone(event.target.value)}
            />
          </div>
          <Button
            onClick={sendTest}
            disabled={send.isPending || testPhone.replace(/\D/g, '').length < 10}
          >
            <SendHorizonal aria-hidden="true" className="mr-2 h-4 w-4" />
            {send.isPending ? 'Enviando...' : 'Enviar teste'}
          </Button>
        </CardContent>
        {send.data && (
          <CardContent className="pt-0">
            <p
              className={cn(
                'flex items-start gap-2 text-sm',
                send.data.success ? 'text-emerald-700' : 'text-destructive',
              )}
            >
              {send.data.success ? (
                <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{send.data.message}</span>
            </p>
          </CardContent>
        )}
      </Card>
    </div>
  );
}
