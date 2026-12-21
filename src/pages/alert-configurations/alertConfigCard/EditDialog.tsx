import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Hash, Mail, MessageCircle, MessageSquare, Save, Users, Webhook, X } from "lucide-react";
import { TEMPLATE_VARIABLES, alertTypeLabels, renderPreview } from "./constantes";

interface EditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  uid: string;
  alertType: string;
  icon: React.ComponentType<{ className?: string }>;
  template: string;
  onTemplateChange: (value: string) => void;
  whatsapp: string;
  onWhatsappChange: (value: string) => void;
  /** Canal que o aviso da pagina mandou corrigir: recebe o foco ao abrir. */
  focoInicial?: 'whatsapp' | 'email' | 'slack' | 'zapp' | null;
  sms: string;
  onSmsChange: (value: string) => void;
  emails: string;
  onEmailsChange: (value: string) => void;
  slack: string;
  onSlackChange: (value: string) => void;
  zappGroups: string;
  onZappGroupsChange: (value: string) => void;
  zappRecipients: string;
  onZappRecipientsChange: (value: string) => void;
  n8nUrl: string;
  onN8nUrlChange: (value: string) => void;
  onSave: () => void;
  saving: boolean;
}

export function EditDialog({
  open,
  onOpenChange,
  uid,
  alertType,
  icon: AlertIcon,
  template,
  onTemplateChange,
  whatsapp,
  onWhatsappChange,
  focoInicial = null,
  sms,
  onSmsChange,
  emails,
  onEmailsChange,
  slack,
  onSlackChange,
  zappGroups,
  onZappGroupsChange,
  zappRecipients,
  onZappRecipientsChange,
  n8nUrl,
  onN8nUrlChange,
  onSave,
  saving,
}: EditDialogProps) {
  return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className="max-w-2xl"
          /* QA-155: quando a pagina manda corrigir um canal pendente, o foco fica
             com o campo desse canal. O Radix reverte o foco para o titulo depois
             de aplicar o dele, entao o foco automatico e cancelado e refeito. */
          onOpenAutoFocus={
            focoInicial
              ? (evento) => {
                  evento.preventDefault();
                  const sufixo = focoInicial === 'email' ? 'emails' : focoInicial;
                  document.getElementById(`${uid}-${sufixo}`)?.focus();
                }
              : undefined
          }
        >
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-primary/10">
                <AlertIcon className="w-5 h-5 text-primary" />
              </div>
              Editar {alertTypeLabels[alertType] || alertType}
            </DialogTitle>
            <DialogDescription>
              Configure o template e os destinatários das notificações
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor={`${uid}-template`}>Template da Mensagem</Label>
              <Textarea
                id={`${uid}-template`}
                value={template}
                onChange={(e) => onTemplateChange(e.target.value)}
                placeholder="Use {{driver_name}}, {{order_ref}}, {{eta_min}} como variáveis..."
                rows={4}
                className="font-mono text-sm"
              />
              <p className="text-xs text-muted-foreground">
                Variáveis disponíveis: {TEMPLATE_VARIABLES.map((v) => `{{${v}}}`).join(', ')}
              </p>
              {template.trim() && (
                <div className="p-3 rounded-xl bg-secondary/50 border border-border/50 space-y-1">
                  <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Prévia com dados de exemplo
                  </Label>
                  <p className="text-sm text-foreground/90 whitespace-pre-wrap">
                    {renderPreview(template)}
                  </p>
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor={`${uid}-whatsapp`} className="flex items-center gap-2">
                  <MessageCircle aria-hidden="true" className="w-4 h-4 text-success" />
                  WhatsApp (números ou grupo)
                </Label>
                <Input
                  id={`${uid}-whatsapp`}
                  value={whatsapp}
                  onChange={(e) => onWhatsappChange(e.target.value)}
                  placeholder="5511999999999, 120363000000000000@g.us"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor={`${uid}-sms`} className="flex items-center gap-2">
                  <MessageSquare aria-hidden="true" className="w-4 h-4 text-warning" />
                  SMS (números)
                </Label>
                <Input
                  id={`${uid}-sms`}
                  value={sms}
                  onChange={(e) => onSmsChange(e.target.value)}
                  placeholder="5511999999999, 5511888888888"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor={`${uid}-emails`} className="flex items-center gap-2">
                  <Mail aria-hidden="true" className="w-4 h-4 text-info" />
                  Email (endereços)
                </Label>
                <Input
                  id={`${uid}-emails`}
                  value={emails}
                  onChange={(e) => onEmailsChange(e.target.value)}
                  placeholder="email@empresa.com"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor={`${uid}-slack`} className="flex items-center gap-2">
                  <Hash aria-hidden="true" className="w-4 h-4 text-accent" />
                  Slack (canais)
                </Label>
                <Input
                  id={`${uid}-slack`}
                  value={slack}
                  onChange={(e) => onSlackChange(e.target.value)}
                  placeholder="#alertas, #operacoes"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor={`${uid}-n8n`} className="flex items-center gap-2">
                  <Webhook aria-hidden="true" className="w-4 h-4 text-warning" />
                  N8N Webhook URL
                </Label>
                <Input
                  id={`${uid}-n8n`}
                  value={n8nUrl}
                  onChange={(e) => onN8nUrlChange(e.target.value)}
                  placeholder="https://n8n.example.com/webhook/..."
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${uid}-zapp-grupos`} className="flex items-center gap-2">
                <Users aria-hidden="true" className="w-4 h-4 text-success" />
                Zapp — grupos de trabalho (JIDs)
              </Label>
              <Input
                id={`${uid}-zapp-grupos`}
                value={zappGroups}
                onChange={(e) => onZappGroupsChange(e.target.value)}
                placeholder="120363123456789012@g.us, 120363987654321098@g.us"
              />
              <p className="text-xs text-muted-foreground">
                ID do grupo no WhatsApp, no formato <code>{"<numero>@g.us"}</code> (só dígitos antes de
                @g.us). O envio sai pelo Zapp Web V2; formato inválido é recusado ao salvar.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${uid}-zapp`} className="flex items-center gap-2">
                <MessageCircle aria-hidden="true" className="w-4 h-4 text-success" />
                Zapp — colaboradores (telefone ou e-mail)
              </Label>
              <Input
                id={`${uid}-zapp`}
                value={zappRecipients}
                onChange={(e) => onZappRecipientsChange(e.target.value)}
                placeholder="maria@promo.com.br, 5541999998888"
              />
              <p className="text-xs text-muted-foreground">
                Contato individual no WhatsApp do Zapp Web V2. Telefone com DDI ou e-mail do
                colaborador (o telefone é buscado no espelho do DP); JID de grupo{" "}
                <code>{"<numero>@g.us"}</code> também é aceito. Formato inválido é recusado ao
                salvar.
              </p>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              <X aria-hidden="true" className="w-4 h-4 mr-1" />
              Cancelar
            </Button>
            <Button variant="gradient" onClick={onSave} disabled={saving}>
              <Save aria-hidden="true" className="w-4 h-4 mr-1" />
              Salvar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
  );
}
