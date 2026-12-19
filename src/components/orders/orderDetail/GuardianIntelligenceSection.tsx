import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Clock, Phone, Shield, Camera, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { toChamadaUrl, toConversaUrl } from '@/lib/phone';
import type { Order } from './tipos';

/**
 * Item 555: o botao so mostrava um toast. Agora abre a conversa de verdade no
 * Zapp/WhatsApp, com o numero do pedido na mensagem para o fornecedor saber do
 * que se trata. `toConversaUrl` devolve `null` para telefone invalido ou fixo
 * (WhatsApp so atende celular), e nesse caso o operador e avisado em vez de
 * ficar sem resposta.
 */
function abrirWhatsAppDoFornecedor(contato: string, pedido?: string | null): void {
  const referencia = pedido ? ` (pedido ${pedido})` : '';
  const url = toConversaUrl(contato, `Ola! Falo sobre um pedido em andamento${referencia}.`);
  if (!url) {
    toast.error('Telefone do fornecedor nao e um celular valido — nao da para abrir o WhatsApp.');
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

/**
 * Ligar sai pela central do Hello: fila, gravacao e historico no sistema, em vez
 * do celular pessoal de quem atende. Aceita fixo (`toChamadaUrl`), que o
 * WhatsApp recusa — por isso um fornecedor so com fixo ganha o botao de ligar
 * mesmo sem o de WhatsApp.
 */
function abrirChamadaDoFornecedor(contato: string, pedido?: string | null): void {
  const url = toChamadaUrl(contato, { ref: pedido ?? null });
  if (!url) {
    toast.error('Telefone do fornecedor nao e um numero valido — nao da para abrir a central.');
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

export function GuardianIntelligenceSection({ order }: { order: Order }) {
  return (
    <>
      {/* Guardian Intelligence Section */}
      {(order.status === 'ON_GOING' || (order.requiresPod && !order.podReceived)) && (
        <div className="glass-card p-4 rounded-lg border-primary/20 bg-primary/5 animate-in zoom-in-95 duration-300">
          <h3 className="text-sm font-semibold text-primary mb-3 flex items-center gap-2">
            <Shield aria-hidden="true" className="w-4 h-4" />
            Guardian Intelligence
          </h3>
          <div className="space-y-3">
            {order.status === 'ON_GOING' && (
              <div className="flex items-start gap-3 p-2 rounded bg-background/50 border border-border/50">
                <div className="p-2 rounded-full bg-warning/20">
                  <Clock aria-hidden="true" className="w-4 h-4 text-warning" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium">Monitoramento de Parada</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Motorista monitorado com limite de {order.stalledThresholdMinutes || 15} min.
                    {order.autoNotifySupplier
                      ? ' Notificação automática de fornecedor ativa.'
                      : ' Notificação manual configurada.'}
                  </p>
                </div>
                <Badge variant="outline" className="text-xs uppercase tracking-wider">
                  Ativo
                </Badge>
              </div>
            )}
            {order.requiresPod && !order.podReceived && (
              <div className="flex items-start gap-3 p-2 rounded bg-background/50 border border-border/50">
                <div className="p-2 rounded-full bg-destructive/20">
                  <Camera aria-hidden="true" className="w-4 h-4 text-destructive" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium">Falta Prova de Entrega (POD)</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Este pedido exige comprovação fotográfica. Alerta Guardian disparado para o
                    motorista.
                  </p>
                </div>
                <Badge variant="destructive" className="animate-pulse">
                  Crítico
                </Badge>
              </div>
            )}
            {order.supplierContact && (
              <div className="flex items-center justify-between p-2 rounded bg-secondary/20">
                <div className="flex items-center gap-2">
                  <Phone aria-hidden="true" className="w-3 h-3 text-muted-foreground" />
                  <span className="text-xs font-medium">Fornecedor: {order.supplierContact}</span>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 text-xs px-2"
                    onClick={() => abrirChamadaDoFornecedor(order.supplierContact!, order.internalOrderId || order.lalamoveId)}
                  >
                    Ligar
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    <span className="sr-only">(abre em nova aba)</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 text-xs px-2"
                    onClick={() => abrirWhatsAppDoFornecedor(order.supplierContact!, order.internalOrderId || order.lalamoveId)}
                  >
                    Contatar via WhatsApp
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    <span className="sr-only">(abre em nova aba)</span>
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
