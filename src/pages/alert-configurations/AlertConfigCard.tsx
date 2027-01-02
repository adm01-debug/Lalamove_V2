import { useEffect, useId, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { normalizePhone, isWhatsAppGroupJid } from '../../../supabase/functions/_shared/phone';
import { Bell, Edit, Power, PowerOff, Trash2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { cn } from '@/lib/utils';
import {
  useUpdateAlertConfiguration,
  useDeleteAlertConfiguration,
  AlertConfiguration,
} from '@/hooks/useAlertConfigurations';
import { useTestNotification, TestNotificationChannel } from '@/hooks/useTestNotification';
import { useDirtyTracker, useGuardDeSaida } from '@/hooks/useDirtyTracker';
import { ConfirmarDescarte } from '@/components/ui/confirmar-descarte';
import { Card, CardContent, CardHeader, CardDescription, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  alertTypeDescriptions,
  alertTypeIcons,
  alertTypeLabels,
} from './alertConfigCard/constantes';
import { ChannelGrid } from './alertConfigCard/ChannelGrid';
import { EscalationToggle } from './alertConfigCard/EscalationToggle';
import { RecipientsAccordion } from './alertConfigCard/RecipientsAccordion';
import { TemplatePreview } from './alertConfigCard/TemplatePreview';
import { EditDialog } from './alertConfigCard/EditDialog';

export function AlertConfigCard({
  config,
  index,
  focoChannel = null,
}: {
  config: AlertConfiguration;
  index: number;
  /** Canal que o aviso da pagina mandou corrigir; abre o dialogo no campo certo. */
  focoChannel?: 'whatsapp' | 'email' | 'slack' | 'zapp' | null;
}) {
  const uid = useId();
  // QA-155: `focoChannel` abre o cartao direto no formulario do canal pendente.
  const [isEditing, setIsEditing] = useState(focoChannel !== null);
  const [editedTemplate, setEditedTemplate] = useState(config.message_template || '');
  const [editedWhatsapp, setEditedWhatsapp] = useState(config.whatsapp_numbers?.join(', ') || '');
  const [editedEmails, setEditedEmails] = useState(config.email_addresses?.join(', ') || '');
  const [editedSms, setEditedSms] = useState(config.sms_numbers?.join(', ') || '');
  const [editedSlack, setEditedSlack] = useState(config.slack_channels?.join(', ') || '');
  const [editedZappGroups, setEditedZappGroups] = useState(
    config.zapp_group_jids?.join(', ') || '',
  );
  const [editedZappRecipients, setEditedZappRecipients] = useState(
    config.zapp_recipients?.join(', ') || '',
  );
  const [editedN8nUrl, setEditedN8nUrl] = useState(config.n8n_webhook_url || '');
  const updateMutation = useUpdateAlertConfiguration();
  const deleteMutation = useDeleteAlertConfiguration();
  const testMutation = useTestNotification();
  const AlertIcon = alertTypeIcons[config.alert_type] || Bell;

  // QA-155: o aviso "Canais ligados sem destino" publica o id do cartao e o canal
  // pendente. Ao abrir, rola ate o cartao para o operador ver o formulario aberto.
  useEffect(() => {
    if (!focoChannel) return;
    // `scrollIntoView` nao existe no jsdom; guarda para o teste nao quebrar.
    document
      .getElementById(`alerta-${config.id}`)
      ?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  }, [focoChannel, config.id]);

  // Etapa 191: o formulario nasce do config e nunca era resincronizado (a query
  // fica 1h em cache). Reabre sempre com o que esta na tela, e guarda a versao
  // carregada para a trava de concorrencia.
  const [versaoCarregada, setVersaoCarregada] = useState<string | null>(config.updated_at ?? null);
  const [confirmarDescarteEdicao, setConfirmarDescarteEdicao] = useState(false);

  // Item 235: fechar (X, Cancelar, Esc, clique fora) com alteracao nao salva
  // apagava o que o gestor digitou sem avisar. Mesma guarda da criacao.
  const edicaoInstantanea = useMemo(
    () => ({
      template: editedTemplate,
      whatsapp: editedWhatsapp,
      sms: editedSms,
      emails: editedEmails,
      slack: editedSlack,
      zappGroups: editedZappGroups,
      zappRecipients: editedZappRecipients,
      n8nUrl: editedN8nUrl,
    }),
    [
      editedTemplate,
      editedWhatsapp,
      editedSms,
      editedEmails,
      editedSlack,
      editedZappGroups,
      editedZappRecipients,
      editedN8nUrl,
    ],
  );
  const edicaoCarregada = useMemo(
    () => ({
      template: config.message_template || '',
      whatsapp: config.whatsapp_numbers?.join(', ') || '',
      sms: config.sms_numbers?.join(', ') || '',
      emails: config.email_addresses?.join(', ') || '',
      slack: config.slack_channels?.join(', ') || '',
      zappGroups: config.zapp_group_jids?.join(', ') || '',
      zappRecipients: config.zapp_recipients?.join(', ') || '',
      n8nUrl: config.n8n_webhook_url || '',
    }),
    [config],
  );
  const edicaoSuja = useDirtyTracker(edicaoInstantanea, edicaoCarregada);
  const precisaConfirmarEdicao = isEditing && edicaoSuja;

  const descartarEdicao = () => {
    setConfirmarDescarteEdicao(false);
    setIsEditing(false);
    setEditedTemplate(edicaoCarregada.template);
    setEditedWhatsapp(edicaoCarregada.whatsapp);
    setEditedSms(edicaoCarregada.sms);
    setEditedEmails(edicaoCarregada.emails);
    setEditedSlack(edicaoCarregada.slack);
    setEditedZappGroups(edicaoCarregada.zappGroups);
    setEditedZappRecipients(edicaoCarregada.zappRecipients);
    setEditedN8nUrl(edicaoCarregada.n8nUrl);
  };

  const pedirFechamentoEdicao = (abrir: boolean) => {
    if (abrir) {
      setIsEditing(true);
      return;
    }
    // Salvando: o proprio fluxo de save fecha; nao reabre a confirmacao.
    if (updateMutation.isPending) return;
    if (precisaConfirmarEdicao) {
      setConfirmarDescarteEdicao(true);
      return;
    }
    setIsEditing(false);
  };

  useGuardDeSaida(precisaConfirmarEdicao);
  const handleEdit = () => {
    setEditedTemplate(config.message_template || '');
    setEditedWhatsapp(config.whatsapp_numbers?.join(', ') || '');
    setEditedEmails(config.email_addresses?.join(', ') || '');
    setEditedSms(config.sms_numbers?.join(', ') || '');
    setEditedSlack(config.slack_channels?.join(', ') || '');
    setEditedZappGroups(config.zapp_group_jids?.join(', ') || '');
    setEditedZappRecipients(config.zapp_recipients?.join(', ') || '');
    setEditedN8nUrl(config.n8n_webhook_url || '');
    setVersaoCarregada(config.updated_at ?? null);
    setIsEditing(true);
  };

  // Etapa 237: escalation_enabled existia no banco desde a migration de 21/11,
  // mas nenhuma tela o expunha — o pipeline inteiro de escalonamento ficava
  // desligado em producao (o seed grava false).
  const handleToggleEscalation = () => {
    updateMutation.mutate({
      id: config.id,
      updates: { escalation_enabled: !config.escalation_enabled },
    });
  };
  const handleToggleEnabled = () => {
    updateMutation.mutate({ id: config.id, updates: { is_enabled: !config.is_enabled } });
  };
  const handleToggleChannel = (channel: string, currentValue: boolean | null) => {
    const fieldMap: Record<string, string> = {
      whatsapp: 'notify_whatsapp',
      sms: 'notify_sms',
      email: 'notify_email',
      slack: 'notify_slack',
      n8n: 'notify_n8n_webhook',
      zapp_grupo: 'notify_zapp_group',
      zapp: 'notify_zapp_message',
    };
    updateMutation.mutate({ id: config.id, updates: { [fieldMap[channel]]: !currentValue } });
  };
  const handleSaveEdit = () => {
    // Etapa 69: o número digitado ia cru para o banco e o provedor descartava
    // `(41) 99999-8888` (sem DDI). Normaliza no submit e avisa o que foi rejeitado.
    const typedNumbers = editedWhatsapp
      ? editedWhatsapp
          .split(',')
          .map((s: string) => s.trim())
          .filter(Boolean)
      : [];
    const validNumbers: string[] = [];
    const invalidNumbers: string[] = [];
    for (const typed of typedNumbers) {
      // Grupo de trabalho vai por WhatsApp do Zapp e não tem telefone: o destino
      // é o JID `<id>@g.us`. Sobrevive à normalização sem alteração.
      if (isWhatsAppGroupJid(typed)) {
        validNumbers.push(typed.trim().toLowerCase());
        continue;
      }
      const normalized = normalizePhone(typed);
      if (normalized) validNumbers.push(normalized);
      else invalidNumbers.push(typed);
    }
    // Etapa 78: SMS usa a mesma regra de telefone do WhatsApp — numero sem DDI
    // e descartado pelo provedor e o operador so descobriria na falha.
    const typedSms = editedSms
      ? editedSms
          .split(',')
          .map((s: string) => s.trim())
          .filter(Boolean)
      : [];
    const validSms: string[] = [];
    for (const typed of typedSms) {
      const normalized = normalizePhone(typed);
      if (normalized) validSms.push(normalized);
      else invalidNumbers.push(typed);
    }
    if (invalidNumbers.length > 0) {
      toast.warning(
        invalidNumbers.length === 1
          ? `Número ignorado por não ser um telefone brasileiro válido: ${invalidNumbers[0]}`
          : `${invalidNumbers.length} números ignorados por não serem telefones brasileiros válidos: ${invalidNumbers.join(', ')}`,
      );
    }
    // Zapp (grupos): o CHECK do banco só aceita `<digitos>@g.us` com 10-25
    // dígitos. Normaliza aqui para o operador poder colar só o id numérico, e
    // avisa o que foi rejeitado em vez de o update falhar com erro de constraint.
    const validGroups: string[] = [];
    const invalidGroups: string[] = [];
    for (const typed of editedZappGroups
      .split(',')
      .map((s: string) => s.trim())
      .filter(Boolean)) {
      const digits = (typed.includes('@') ? typed.slice(0, typed.indexOf('@')) : typed).replace(
        /\D/g,
        '',
      );
      if (digits.length >= 10 && digits.length <= 25) validGroups.push(`${digits}@g.us`);
      else invalidGroups.push(typed);
    }
    if (invalidGroups.length > 0) {
      toast.warning(
        invalidGroups.length === 1
          ? `Grupo do Zapp ignorado por não ser um JID válido: ${invalidGroups[0]}`
          : `${invalidGroups.length} grupos do Zapp ignorados por não serem JIDs válidos: ${invalidGroups.join(', ')}`,
      );
    }
    // Zapp (colaborador): telefone com DDI, e-mail do colaborador (o telefone
    // sai do espelho do DP na hora do envio) ou JID de grupo `<digitos>@g.us`.
    // Inválido é recusado aqui para o operador ver o motivo em vez de o alerta
    // falhar calado.
    const validZapp: string[] = [];
    const invalidZapp: string[] = [];
    for (const typed of editedZappRecipients
      .split(',')
      .map((s: string) => s.trim())
      .filter(Boolean)) {
      const minusculo = typed.toLowerCase();
      if (minusculo.endsWith('@g.us')) {
        if (isWhatsAppGroupJid(minusculo)) validZapp.push(minusculo);
        else invalidZapp.push(typed);
        continue;
      }
      if (typed.includes('@')) {
        if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(typed)) validZapp.push(minusculo);
        else invalidZapp.push(typed);
        continue;
      }
      const normalized = normalizePhone(typed);
      if (normalized) validZapp.push(normalized);
      else invalidZapp.push(typed);
    }
    if (invalidZapp.length > 0) {
      toast.warning(
        invalidZapp.length === 1
          ? `Destinatário do Zapp ignorado por não ser telefone, e-mail ou grupo válido: ${invalidZapp[0]}`
          : `${invalidZapp.length} destinatários do Zapp ignorados por não serem telefone, e-mail ou grupo válidos: ${invalidZapp.join(', ')}`,
      );
    }
    const uniqueZapp = [...new Set(validZapp)];
    // `.filter(Boolean)`: texto terminando em virgula gravava destinatario vazio.
    updateMutation.mutate(
      {
        id: config.id,
        updates: {
          message_template: editedTemplate,
          whatsapp_numbers: validNumbers.length > 0 ? validNumbers : null,
          sms_numbers: validSms.length > 0 ? validSms : null,
          email_addresses: editedEmails
            ? editedEmails
                .split(',')
                .map((s: string) => s.trim())
                .filter(Boolean)
            : null,
          slack_channels: editedSlack
            ? editedSlack
                .split(',')
                .map((s: string) => s.trim())
                .filter(Boolean)
            : null,
          zapp_group_jids: validGroups,
          zapp_recipients: uniqueZapp,
          n8n_webhook_url: editedN8nUrl || null,
        },
        esperadoUpdatedAt: versaoCarregada,
      },
      {
        // Etapa 191: so fecha no sucesso. Antes o dialogo fechava antes da resposta
        // e uma falha de rede descartava o que o gestor tinha digitado.
        onSuccess: () => {
          setEditedWhatsapp(validNumbers.join(', '));
          setEditedZappGroups(validGroups.join(', '));
          setEditedZappRecipients(uniqueZapp.join(', '));
          setIsEditing(false);
        },
      },
    );
  };
  const handleTestChannel = (channelKey: TestNotificationChannel) => {
    let recipients: string[] | undefined;
    let webhookUrl: string | undefined;
    if (channelKey === 'whatsapp') recipients = config.whatsapp_numbers || [];
    else if (channelKey === 'email') recipients = config.email_addresses || [];
    else if (channelKey === 'slack') recipients = config.slack_channels || [];
    else if (channelKey === 'zapp_grupo') recipients = config.zapp_group_jids || [];
    else if (channelKey === 'zapp') recipients = config.zapp_recipients || [];
    else if (channelKey === 'n8n') webhookUrl = config.n8n_webhook_url || undefined;
    testMutation.mutate({
      channel: channelKey,
      alertType: config.alert_type,
      recipients,
      webhookUrl,
    });
  };

  const channels = [
    { key: 'whatsapp', enabled: config.notify_whatsapp, recipients: config.whatsapp_numbers },
    { key: 'sms', enabled: config.notify_sms, recipients: config.sms_numbers },
    { key: 'email', enabled: config.notify_email, recipients: config.email_addresses },
    { key: 'slack', enabled: config.notify_slack, recipients: config.slack_channels },
    {
      key: 'n8n',
      enabled: config.notify_n8n_webhook,
      recipients: config.n8n_webhook_url ? ['Webhook configurado'] : null,
    },
    {
      // Canal interno da Promo: grupo de trabalho recebe pelo Zapp Web V2.
      key: 'zapp_grupo',
      enabled: config.notify_zapp_group,
      recipients: config.zapp_group_jids,
    },
    {
      // Colaborador (DP): contato individual pelo WhatsApp do Zapp Web V2.
      key: 'zapp',
      enabled: config.notify_zapp_message,
      recipients: config.zapp_recipients,
    },
  ];
  const activeChannels = channels.filter((c) => c.enabled);

  return (
    <Card
      variant={config.is_enabled ? 'glass' : 'default'}
      hover="lift"
      className={cn(
        'animate-fade-up group relative overflow-hidden',
        !config.is_enabled && 'opacity-60',
      )}
      style={{ animationDelay: `${Math.min(index, 19) * 100}ms` }}
    >
      <div
        className={cn(
          'absolute top-0 left-0 right-0 h-1 transition-opacity duration-300',
          config.is_enabled
            ? 'bg-gradient-to-r from-primary via-accent to-primary opacity-100'
            : 'bg-muted opacity-50',
        )}
      />
      <CardHeader className="pb-3 pt-5">
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  'p-2.5 rounded-xl transition-all duration-300',
                  config.is_enabled
                    ? 'bg-gradient-to-br from-primary/20 to-accent/20 shadow-lg shadow-primary/10'
                    : 'bg-muted',
                )}
              >
                <AlertIcon
                  className={cn(
                    'w-5 h-5 transition-colors',
                    config.is_enabled ? 'text-primary' : 'text-muted-foreground',
                  )}
                />
              </div>
              <div>
                <CardTitle className="text-lg font-semibold">
                  {alertTypeLabels[config.alert_type] || config.alert_type}
                </CardTitle>
                <CardDescription className="mt-0.5">
                  {alertTypeDescriptions[config.alert_type] || config.name}
                </CardDescription>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {config.is_enabled ? (
              <Badge variant="glow-success" size="sm" dot pulse>
                Ativo
              </Badge>
            ) : (
              <Badge variant="inactive" size="sm">
                Inativo
              </Badge>
            )}
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={handleEdit}
              aria-label="Editar configuração"
              className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 group-focus-within:opacity-100 transition-opacity"
            >
              <Edit aria-hidden="true" className="w-4 h-4" />
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  disabled={deleteMutation.isPending}
                  title="Arquivar configuração"
                  className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 group-focus-within:opacity-100 transition-opacity text-destructive hover:text-destructive"
                >
                  <Trash2 aria-hidden="true" className="w-4 h-4" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Arquivar configuração</AlertDialogTitle>
                  <AlertDialogDescription>
                    {`Arquivar a configuração de ${alertTypeLabels[config.alert_type] || config.alert_type}? O alerta para de ser notificado.`}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction onClick={() => deleteMutation.mutate(config.id)}>
                    Arquivar
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
            <Button
              variant={config.is_enabled ? 'outline' : 'gradient'}
              size="sm"
              onClick={handleToggleEnabled}
              disabled={updateMutation.isPending}
              className="gap-1.5"
            >
              {config.is_enabled ? (
                <>
                  <PowerOff aria-hidden="true" className="w-3.5 h-3.5" />
                  Desativar
                </>
              ) : (
                <>
                  <Power aria-hidden="true" className="w-3.5 h-3.5" />
                  Ativar
                </>
              )}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <ChannelGrid
          channels={channels}
          testMutation={testMutation}
          updatePending={updateMutation.isPending}
          onToggleChannel={handleToggleChannel}
          onTestChannel={handleTestChannel}
        />
        <EscalationToggle
          config={config}
          onToggle={handleToggleEscalation}
          disabled={updateMutation.isPending}
        />
        <RecipientsAccordion channels={activeChannels} />
        {config.message_template && <TemplatePreview template={config.message_template} />}
      </CardContent>
      <EditDialog
        open={isEditing}
        onOpenChange={pedirFechamentoEdicao}
        uid={uid}
        focoInicial={focoChannel}
        alertType={config.alert_type}
        icon={AlertIcon}
        template={editedTemplate}
        onTemplateChange={setEditedTemplate}
        whatsapp={editedWhatsapp}
        onWhatsappChange={setEditedWhatsapp}
        sms={editedSms}
        onSmsChange={setEditedSms}
        emails={editedEmails}
        onEmailsChange={setEditedEmails}
        slack={editedSlack}
        onSlackChange={setEditedSlack}
        zappGroups={editedZappGroups}
        onZappGroupsChange={setEditedZappGroups}
        zappRecipients={editedZappRecipients}
        onZappRecipientsChange={setEditedZappRecipients}
        n8nUrl={editedN8nUrl}
        onN8nUrlChange={setEditedN8nUrl}
        onSave={handleSaveEdit}
        saving={updateMutation.isPending}
      />
      <ConfirmarDescarte
        open={confirmarDescarteEdicao}
        onOpenChange={setConfirmarDescarteEdicao}
        onDescartar={descartarEdicao}
      />
    </Card>
  );
}
