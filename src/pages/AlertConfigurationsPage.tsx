import { useMemo, useState, useId } from 'react';
import { toast } from 'sonner';
import { Bell, Webhook, X, Plus, Loader2 } from 'lucide-react';
import {
  useAlertConfigurations,
  useCreateAlertConfiguration,
} from '@/hooks/useAlertConfigurations';
import type { Database } from '@/integrations/supabase/types';

type AlertConfigurationDbType = Database['public']['Enums']['alert_type'];
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { AlertConfigCard } from './alert-configurations/AlertConfigCard';
import { separarDestinos } from './alert-configurations/separarDestinos';
import { ConfirmarDescarte } from '@/components/ui/confirmar-descarte';
import { useBloqueioDeSaida, useGuardDeSaida } from '@/hooks/useDirtyTracker';

// O par (alert_type, channel) e unico no banco. Alertas sem configuracao nao
// podem ser desligados nem escalados, por isso a tela precisa permitir criar.
const ALL_ALERT_TYPES: { value: string; label: string }[] = [
  { value: 'DRIVER_BLOCKED', label: 'Motorista Bloqueado' },
  { value: 'ROUTE_DEVIATION', label: 'Desvio de Rota' },
  { value: 'DRIVER_STOPPED', label: 'Motorista Parado' },
  { value: 'LATE_DELIVERY', label: 'Entrega Atrasada' },
  { value: 'APPROVAL_REQUIRED', label: 'Aprovacao Necessaria' },
  { value: 'ORDER_CANCELLED', label: 'Pedido Cancelado' },
  { value: 'INTEGRATION_FAILURE', label: 'Falha de Integracao' },
  // Eventos geo (plano Google Maps, etapa 72): sem estas linhas o formulário
  // "Nova config." não permitia criar configuração para um tipo geo — só apareciam
  // os que já tinham seed na migration `geo_foundation`. Um tipo geo sem config
  // (ex.: deletado pelo operador) não podia ser recriado pela UI.
  { value: 'DRIVER_APPROACHING_PICKUP', label: 'Motorista aproximando da coleta' },
  { value: 'DRIVER_ARRIVED_PICKUP', label: 'Motorista chegou na coleta' },
  { value: 'DRIVER_APPROACHING_DELIVERY', label: 'Motorista aproximando da entrega' },
  { value: 'DRIVER_ARRIVED_DELIVERY', label: 'Motorista chegou na entrega' },
  { value: 'ETA_DELAY', label: 'Atraso previsto pelo ETA' },
  { value: 'SUPPLIER_DELAY_NOTICE', label: 'Aviso de atraso ao fornecedor' },
  { value: 'MISSING_POD', label: 'POD não anexado' },
  { value: 'GEO_BUDGET_WARNING', label: 'Orçamento geo próximo do limite' },
  // Etapa 181: alerta semanal de regressao de navegacao (cron
  // navegacao-alerta-regressao). Sem esta linha o dono nao consegue apontar o
  // WhatsApp que recebe o aviso.
  { value: 'NAVIGATION_REGRESSION', label: 'Regressão de navegação (Voltar / tela sem saída)' },
];

function LoadingSkeleton() {
  return (
    <div className="space-y-4">
      {[1, 2, 3].map((i) => (
        <Card key={i} variant="glass" className="animate-pulse">
          <div className="p-6">
            <div className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-xl" />
              <div className="space-y-2">
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-4 w-72" />
              </div>
            </div>
          </div>
          <div className="px-6 pb-6">
            <Skeleton className="h-12 w-full rounded-xl" />
          </div>
        </Card>
      ))}
    </div>
  );
}

export function AlertConfigurationsPage() {
  const { data: configs, isLoading, error, refetch } = useAlertConfigurations();
  const createMutation = useCreateAlertConfiguration();
  const [isCreating, setIsCreating] = useState(false);
  const [newType, setNewType] = useState('');
  const [newWhatsapp, setNewWhatsapp] = useState('');
  const [newEmails, setNewEmails] = useState('');
  const [confirmarDescarte, setConfirmarDescarte] = useState(false);
  const newAlertUid = useId();

  // Canal ligado em alguma configuracao mas sem nenhum destinatario cadastrado:
  // a notificacao nao sai. E o estado real, lido dos proprios dados da tela.
  const pendingChannels = useMemo(() => {
    const defs = [
      {
        key: 'whatsapp',
        label: 'WhatsApp',
        secret: 'EVOLUTION_API_KEY',
        enabled: 'notify_whatsapp',
      },
      { key: 'email', label: 'E-mail', secret: 'RESEND_API_KEY', enabled: 'notify_email' },
      { key: 'slack', label: 'Slack', secret: 'SLACK_WEBHOOK_URL', enabled: 'notify_slack' },
      {
        key: 'zapp',
        label: 'Zapp (colaboradores)',
        secret: 'ZAPP_API_URL',
        enabled: 'notify_zapp_message',
      },
    ] as const;
    type Config = NonNullable<typeof configs>[number];
    const comDestino = (c: Config, key: string) =>
      key === 'slack'
        ? (c.slack_channels?.length ?? 0) > 0
        : key === 'email'
          ? (c.email_addresses?.length ?? 0) > 0
          : key === 'zapp'
            ? (c.zapp_recipients?.length ?? 0) > 0
            : (c.whatsapp_numbers?.length ?? 0) > 0;
    // QA-155: o aviso precisa apontar para o cartao que resolve o problema. Antes o
    // botao "Configurar" levava a `#configuracoes`, ancora que nao existe em nenhum
    // lugar do app — clicar nao fazia nada. Cada entrada carrega o id do primeiro
    // alerta que esta ligado sem destino.
    return defs
      .map((d) => {
        const c = (configs ?? []).find(
          (cfg) => Boolean(cfg[d.enabled as keyof typeof cfg]) && !comDestino(cfg, d.key),
        );
        return c ? { key: d.key, label: d.label, secret: d.secret, alertaId: `alerta-${c.id}` } : null;
      })
      .filter((d): d is NonNullable<typeof d> => d !== null);
  }, [configs]);
  const [newSlack, setNewSlack] = useState('');

  // Um alerta pode ter varias linhas (uma por canal). "Ja configurado" e por
  // tipo, senao a tela oferece criar a segunda linha do mesmo tipo e o
  // liga/desliga passa a ter dois donos.
  const availableTypes = ALL_ALERT_TYPES.filter(
    (t) => !(configs ?? []).some((c) => c.alert_type === t.value),
  );

  // UX-127: fechar o formulario de nova configuracao com dado pede confirmacao.
  const sujo =
    newType.length > 0 ||
    newWhatsapp.trim().length > 0 ||
    newEmails.trim().length > 0 ||
    newSlack.trim().length > 0;
  useGuardDeSaida(sujo && isCreating);

  const limparNovos = () => {
    setNewType('');
    setNewWhatsapp('');
    setNewEmails('');
    setNewSlack('');
  };

  const pedirFechamento = () => {
    if (sujo) {
      setConfirmarDescarte(true);
      return;
    }
    setIsCreating(false);
  };

  const descartar = () => {
    setConfirmarDescarte(false);
    setIsCreating(false);
    limparNovos();
  };

  // Item 278: sair pelo menu com configuracao em digitacao tambem avisa.
  useBloqueioDeSaida(sujo && isCreating, descartar);

  const handleCreate = () => {
    if (!newType) return;
    const { numeros, grupos, invalidos } = separarDestinos(newWhatsapp);
    if (invalidos.length > 0) {
      toast.error(
        `Destino de WhatsApp inválido: ${invalidos.join(', ')}. Use telefone com DDD ou <id do grupo>@g.us.`,
      );
      return;
    }
    createMutation.mutate(
      {
        alert_type: newType as AlertConfigurationDbType,
        channel: 'email',
        name: ALL_ALERT_TYPES.find((t) => t.value === newType)?.label ?? newType,
        is_enabled: true,
        message_template: null,
        notify_whatsapp: numeros.length > 0,
        notify_email: newEmails.trim().length > 0,
        notify_slack: newSlack.trim().length > 0,
        notify_n8n_webhook: false,
        notify_sms: false,
        notify_zapp_group: grupos.length > 0,
        zapp_group_jids: grupos,
        // Canal Zapp por contato direto (20261229000000): a configuracao nova
        // nasce sem contato e o cartao liga se precisar.
        notify_zapp_message: false,
        zapp_recipients: [],
        sms_numbers: [],
        whatsapp_numbers: numeros,
        email_addresses: newEmails
          ? newEmails
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : [],
        slack_channels: newSlack
          ? newSlack
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : [],
        n8n_webhook_url: null,
        min_interval_seconds: 300,
        dedup_window_seconds: 300,
        escalation_enabled: false,
        escalation_after_seconds: 900,
        escalation_email_addresses: [],
        escalation_whatsapp_numbers: [],
        escalation_slack_channels: [],
        fallback_channel: null,
        fallback_recipients: [],
        conditions: null,
      },
      {
        onSuccess: () => {
          setIsCreating(false);
          setNewType('');
          setNewWhatsapp('');
          setNewEmails('');
          setNewSlack('');
        },
      },
    );
  };
  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <h2 className="text-3xl font-bold tracking-tight">
            <span className="gradient-text">Configurações</span> de Alertas
          </h2>
          <p className="text-muted-foreground">
            Gerencie os canais de notificação e templates para cada tipo de alerta
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="gradient" size="lg" className="gap-1.5">
            <Bell aria-hidden="true" className="w-4 h-4" />
            {configs?.filter((c) => c.is_enabled).length || 0} ativos
          </Badge>
          <Button
            variant="gradient"
            size="sm"
            className="gap-1.5"
            onClick={() => setIsCreating(true)}
            disabled={availableTypes.length === 0}
          >
            <Plus aria-hidden="true" className="w-4 h-4" />
            Nova config.
          </Button>
        </div>
      </div>

      {/* O aviso so aparece para canais ligados sem destino cadastrado. */}
      {pendingChannels.length > 0 && (
        <Card variant="glass" className="border-warning/40 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-warning/5 to-amber/5" />
          <CardContent className="flex items-center gap-4 py-5 relative">
            <div className="p-3 rounded-xl bg-gradient-to-br from-warning/20 to-amber/20 shadow-lg shadow-warning/10">
              <Webhook aria-hidden="true" className="w-6 h-6 text-warning" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold text-foreground">Canais ligados sem destino</p>
              <p className="text-sm text-muted-foreground mt-0.5">
                {pendingChannels.map((c, i) => (
                  <span key={c.key}>
                    {i > 0 ? ', ' : ''}
                    {c.label}{' '}
                    <code className="text-xs bg-secondary px-1.5 py-0.5 rounded font-mono">
                      {c.secret}
                    </code>
                  </span>
                ))}{' '}
                — ligados sem nenhum destinatário. Cadastre ao menos um destino no cartão do alerta.
              </p>
            </div>
            <Button variant="warning" size="sm" asChild>
              <a href={`#${pendingChannels[0].alertaId}`}>Configurar</a>
            </Button>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <LoadingSkeleton />
      ) : error ? (
        <Card variant="glass" className="border-destructive/40">
          <CardContent className="py-8 text-center">
            <div className="p-4 rounded-full bg-destructive/10 w-fit mx-auto mb-4">
              <X aria-hidden="true" className="w-8 h-8 text-destructive" />
            </div>
            <p className="text-destructive font-medium">Erro ao carregar configurações</p>
            <p className="text-sm text-muted-foreground mt-1">{error.message}</p>
            <Button variant="outline" size="sm" className="mt-4" onClick={() => void refetch()}>
              Tentar novamente
            </Button>
          </CardContent>
        </Card>
      ) : configs?.length === 0 ? (
        <Card variant="gradient" className="border-dashed">
          <CardContent className="py-16 text-center">
            <div className="p-4 rounded-2xl bg-primary/10 w-fit mx-auto mb-4">
              <Bell aria-hidden="true" className="w-12 h-12 text-primary" />
            </div>
            <p className="text-lg font-medium text-foreground">Nenhuma configuração encontrada</p>
            <p className="text-muted-foreground mt-1">As configurações de alerta aparecerão aqui</p>
            <Button
              variant="gradient"
              className="mt-5 gap-1.5"
              onClick={() => setIsCreating(true)}
              disabled={availableTypes.length === 0}
            >
              <Plus aria-hidden="true" className="w-4 h-4" />
              Criar primeira config.
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {/* QA-155: id por cartao para o aviso de canal sem destino conseguir
              levar o operador ate a configuracao que precisa ser corrigida. */}
          {configs?.map((config, index) => (
            <div key={config.id} id={`alerta-${config.id}`} className="scroll-mt-24">
              <AlertConfigCard
                config={config}
                index={index}
                /* QA-155: abre direto no campo do canal pendente. */
                focoChannel={
                  pendingChannels.find((c) => c.alertaId === `alerta-${config.id}`)?.key ?? null
                }
              />
            </div>
          ))}
        </div>
      )}

      <Dialog open={isCreating} onOpenChange={(aberto) => (aberto ? setIsCreating(true) : pedirFechamento())}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-primary/10">
                <Bell aria-hidden="true" className="w-5 h-5 text-primary" />
              </div>
              Nova configuração de alerta
            </DialogTitle>
            <DialogDescription>
              Escolha o tipo de alerta e os destinatários iniciais. Você pode ajustar tudo depois.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label id={`${newAlertUid}-type`}>Tipo de alerta</Label>
              <Select value={newType} onValueChange={setNewType}>
                <SelectTrigger aria-labelledby={`${newAlertUid}-type`}>
                  <SelectValue placeholder="Selecione o tipo" />
                </SelectTrigger>
                <SelectContent>
                  {availableTypes.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${newAlertUid}-whatsapp`}>WhatsApp (números ou grupo, separados por vírgula)</Label>
              <Input
                id={`${newAlertUid}-whatsapp`}
                value={newWhatsapp}
                onChange={(e) => setNewWhatsapp(e.target.value)}
                placeholder="5511999999999, 120363000000000000@g.us"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${newAlertUid}-emails`}>Email (endereços, separados por vírgula)</Label>
              <Input
                id={`${newAlertUid}-emails`}
                value={newEmails}
                onChange={(e) => setNewEmails(e.target.value)}
                placeholder="operacoes@empresa.com"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${newAlertUid}-slack`}>Slack (canais, separados por vírgula)</Label>
              <Input
                id={`${newAlertUid}-slack`}
                value={newSlack}
                onChange={(e) => setNewSlack(e.target.value)}
                placeholder="#alertas"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              O escalonamento automático começa desligado. Ative por configuração depois de validar
              os canais.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={pedirFechamento}>
              <X aria-hidden="true" className="w-4 h-4 mr-1" />
              Cancelar
            </Button>
            <Button
              variant="gradient"
              onClick={handleCreate}
              disabled={!newType || createMutation.isPending}
            >
              {createMutation.isPending ? (
                <Loader2 aria-hidden="true" className="w-4 h-4 mr-1 animate-spin" />
              ) : (
                <Plus aria-hidden="true" className="w-4 h-4 mr-1" />
              )}
              Criar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmarDescarte
        open={confirmarDescarte}
        onOpenChange={setConfirmarDescarte}
        onDescartar={descartar}
      />
    </div>
  );
}
