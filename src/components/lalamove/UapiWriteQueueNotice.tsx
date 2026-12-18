import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import { useUapiWriteQueue, type UapiWriteQueueItem } from '@/hooks/useLalamoveUapi';

/**
 * B-EDGE-04: o gateway da Lalamove recusa escrita vinda do servidor, então
 * favoritar/bloquear motorista, avaliar e resgatar cupom são registrados pelo
 * app e executados pelo coletor dentro da página autenticada (a cada ~30 min).
 * Sem este aviso o operador clica, não vê nada mudar e conclui que quebrou.
 */
const ROTULO: Record<string, string> = {
  'favorite-driver': 'Favorito de motorista',
  'block-driver': 'Bloqueio de motorista',
  'rate-driver': 'Avaliação de motorista',
  'exchange-coupon': 'Resgate de cupom',
};

const ESTILO: Record<UapiWriteQueueItem['status'], { icon: typeof Clock; texto: string }> = {
  pendente: { icon: Clock, texto: 'Na fila' },
  processando: { icon: Clock, texto: 'Enviando' },
  feito: { icon: CheckCircle2, texto: 'Aplicado' },
  falhou: { icon: XCircle, texto: 'Falhou' },
};

export function UapiWriteQueueNotice({ actions }: { actions: string[] }) {
  const { data } = useUapiWriteQueue();
  const itens = (data ?? []).filter((i) => actions.includes(i.action));
  if (itens.length === 0) return null;

  return (
    <div className="space-y-1 rounded-md border border-border bg-muted/40 p-2">
      <p className="text-xs font-medium text-foreground">Pedidos recentes</p>
      <ul className="space-y-1">
        {itens.map((item) => {
          const estilo = ESTILO[item.status];
          const Icone = estilo.icon;
          return (
            <li key={item.id} className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <Icone className="mt-0.5 h-3 w-3 shrink-0" />
              <span className="min-w-0">
                <span className="text-foreground">{ROTULO[item.action] ?? item.action}</span>
                {' · '}
                {estilo.texto}
                {item.status === 'falhou' && item.error ? `: ${item.error}` : ''}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}