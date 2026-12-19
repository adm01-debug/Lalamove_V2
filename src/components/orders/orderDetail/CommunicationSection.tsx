import { ArrowDownLeft, ArrowUpRight, MessageSquare } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { Order } from './tipos';
import { useOrderMessages, type OrderMessage } from '@/hooks/useOrderMessages';
import { mascararTelefone } from './mascararTelefone';
import { ManualMessageComposer } from './ManualMessageComposer';
import { aguardandoOperador } from './aguardandoOperador';
import { formatCurrency } from '@/lib/format';

const ROTULO_CANAL: Record<string, string> = {
  whatsapp: 'WhatsApp',
  zapp: 'Zapp',
  sms: 'SMS',
  push: 'Push',
  email: 'E-mail',
};

const ROTULO_STATUS: Record<string, string> = {
  queued: 'Na fila',
  pending: 'Pendente',
  sent: 'Enviada',
  delivered: 'Entregue',
  read: 'Lida',
  failed: 'Falhou',
  undelivered: 'Não entregue',
  expired: 'Expirada',
};

const COR_STATUS: Record<string, string> = {
  delivered: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  read: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  sent: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
  queued: 'bg-muted text-muted-foreground border-border',
  pending: 'bg-muted text-muted-foreground border-border',
  failed: 'bg-destructive/15 text-destructive border-destructive/30',
  undelivered: 'bg-destructive/15 text-destructive border-destructive/30',
  expired: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
};


function formatarCusto(centavos: number): string {
  return formatCurrency(centavos / 100);
}

function LinhaMensagem({ mensagem }: { mensagem: OrderMessage }) {
  const enviada = mensagem.direction === 'outbound';
  const data = mensagem.sent_at ?? mensagem.occurred_at ?? mensagem.createdAt;
  const status = mensagem.status ?? 'pending';

  return (
    <li className="flex gap-3 py-2 border-b border-border/40 last:border-0">
      <span
        className={`mt-0.5 h-6 w-6 shrink-0 rounded-full flex items-center justify-center ${
          enviada ? 'bg-sky-500/15 text-sky-400' : 'bg-emerald-500/15 text-emerald-400'
        }`}
        aria-label={enviada ? 'Mensagem enviada' : 'Mensagem recebida'}
      >
        {enviada ? <ArrowUpRight aria-hidden="true" className="w-3.5 h-3.5" /> : <ArrowDownLeft aria-hidden="true" className="w-3.5 h-3.5" />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="outline" className="text-xs py-0 px-1.5">
            {ROTULO_CANAL[mensagem.channel] ?? mensagem.channel}
          </Badge>
          <Badge variant="outline" className={`text-xs py-0 px-1.5 ${COR_STATUS[status] ?? ''}`}>
            {ROTULO_STATUS[status] ?? status}
          </Badge>
          <span className="text-xs text-muted-foreground">{mensagem.event}</span>
          {mensagem.reason === 'texto_livre' && (
            <Badge
              variant="outline"
              className="text-xs py-0 px-1.5 bg-amber-500/15 text-amber-400 border-amber-500/30"
            >
              Aguardando operador
            </Badge>
          )}
          <span className="text-xs text-muted-foreground/70 ml-auto">
            {data ? new Date(data).toLocaleString('pt-BR') : '—'}
          </span>
        </div>
        {mensagem.body_preview && (
          <p className="text-xs text-foreground/80 mt-1 line-clamp-2">{mensagem.body_preview}</p>
        )}
        <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-muted-foreground/70">
          <span className="font-mono">{mascararTelefone(mensagem.recipient_phone)}</span>
          {mensagem.template_key && <span>{mensagem.template_key}</span>}
          {mensagem.cost_cents ? <span>{formatarCusto(mensagem.cost_cents)}</span> : null}
          {mensagem.error_code && <span className="text-destructive">{mensagem.error_code}</span>}
          {mensagem.operatorNome && <span>por {mensagem.operatorNome}</span>}
        </div>
      </div>
    </li>
  );
}

/**
 * Aba "Comunicação" do pedido (etapa 131 do plano de mensageria): mostra tudo o
 * que foi enviado ao motorista e o que ele respondeu, lendo o ledger
 * `notification_messages` filtrado por `order_id`.
 */
export function CommunicationSection({ order }: { order: Order }) {
  const { data: mensagens, isLoading, isError } = useOrderMessages(order.id);
  const lista = mensagens ?? [];
  const custoTotal = lista.reduce((soma, m) => soma + (m.cost_cents ?? 0), 0);
  const falhas = lista.filter((m) => m.status === 'failed' || m.status === 'undelivered').length;
  const esperando = aguardandoOperador(lista);

  return (
    <div className="glass-card p-4 rounded-lg">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
          <MessageSquare aria-hidden="true" className="w-4 h-4" />
          Comunicação com o motorista
        </h3>
        {esperando && (
          <Badge
            variant="outline"
            className="text-xs py-0 px-1.5 bg-amber-500/15 text-amber-400 border-amber-500/30"
          >
            Aguardando operador
          </Badge>
        )}
        {lista.length > 0 && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>{lista.length} mensagem(ns)</span>
            {custoTotal > 0 && <span>custo {formatarCusto(custoTotal)}</span>}
            {falhas > 0 && <span className="text-destructive">{falhas} com falha</span>}
          </div>
        )}
      </div>

      {isLoading && <p className="text-xs text-muted-foreground">Carregando conversa…</p>}

      {isError && (
        <p className="text-xs text-destructive">Não foi possível carregar a conversa deste pedido.</p>
      )}

      {!isLoading && !isError && lista.length === 0 && (
        <p className="text-xs text-muted-foreground">
          Nenhuma mensagem trocada com o motorista neste pedido. Os avisos automáticos (a caminho,
          chegou, entregue) aparecem aqui assim que forem enviados.
        </p>
      )}

      {lista.length > 0 && (
        <ul className="divide-y divide-border/30">
          {lista.map((mensagem) => (
            <LinhaMensagem key={mensagem.id} mensagem={mensagem} />
          ))}
        </ul>
      )}

      {order.driverId ? (
        <ManualMessageComposer orderId={order.id} driverName={order.driverName} />
      ) : (
        <p className="text-xs text-muted-foreground mt-3 pt-3 border-t border-border/40">
          Vincule o motorista ao pedido para escrever para ele por aqui.
        </p>
      )}
    </div>
  );
}