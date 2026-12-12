import type { OrderMessage } from '@/hooks/useOrderMessages';

function instante(mensagem: OrderMessage): number {
  return new Date(mensagem.occurred_at ?? mensagem.createdAt).getTime();
}

/**
 * Etapa 115 do plano de mensageria: resposta em texto livre do motorista.
 *
 * O texto livre nao tem efeito automatico - quem responde e o operador, na fila
 * do Zapp. O pedido so precisa avisar que a ultima palavra da conversa foi do
 * motorista, senao o recado morre no ledger sem ninguem ver.
 */
export function aguardandoOperador(mensagens: OrderMessage[]): boolean {
  if (mensagens.length === 0) return false;
  const ultima = mensagens.reduce((maisRecente, atual) =>
    instante(atual) > instante(maisRecente) ? atual : maisRecente,
  );
  return ultima.direction === 'inbound';
}
