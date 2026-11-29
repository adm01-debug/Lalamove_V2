/**
 * Pontualidade: uma unica regra para painel, SLA e relatorios.
 *
 * O prazo contratual e `estimated_delivery`. Pedido sem prazo ou sem entrega
 * registrada nao e pontual nem atrasado: e **nao mensuravel** e fica fora do
 * denominador (antes ele entrava como pontual e inflava o numero).
 */

export interface PedidoPontualidade {
  actual_delivery?: string | null;
  estimated_delivery?: string | null;
  /** Fallback so para relatorios que trazem o atraso pronto em minutos. */
  delay_minutes?: number | null;
}

export interface ResultadoPontualidade {
  /** Pedidos medidos (com entrega e prazo registrados). */
  mensuraveis: number;
  /** Pedidos entregues dentro do prazo. */
  noPrazo: number;
  /** Pedidos com entrega registrada, mas sem prazo — nao entram na conta. */
  semPrazo: number;
  /** Percentual 0..100 arredondado; `null` quando nada e mensuravel. */
  taxa: number | null;
}

function tempo(valor: string | null | undefined): number | null {
  if (!valor) return null;
  const ms = new Date(valor).getTime();
  return Number.isNaN(ms) ? null : ms;
}

/** `true`/`false` quando da para medir; `null` quando falta dado. */
export function pedidoNoPrazo(pedido: PedidoPontualidade): boolean | null {
  const entrega = tempo(pedido.actual_delivery);
  if (entrega === null) return null;

  const prazo = tempo(pedido.estimated_delivery);
  if (prazo !== null) return entrega <= prazo;

  if (typeof pedido.delay_minutes === 'number') return pedido.delay_minutes <= 0;

  return null;
}

export function calcularPontualidade(pedidos: PedidoPontualidade[]): ResultadoPontualidade {
  let mensuraveis = 0;
  let noPrazo = 0;
  let semPrazo = 0;

  for (const pedido of pedidos) {
    const resultado = pedidoNoPrazo(pedido);
    if (resultado === null) {
      if (tempo(pedido.actual_delivery) !== null) semPrazo++;
      continue;
    }
    mensuraveis++;
    if (resultado) noPrazo++;
  }

  return {
    mensuraveis,
    noPrazo,
    semPrazo,
    taxa: mensuraveis > 0 ? Math.round((noPrazo / mensuraveis) * 100) : null,
  };
}

/** Versao com uma casa decimal, para relatorios. */
export function calcularPontualidadeDecimal(pedidos: PedidoPontualidade[]): number {
  const { mensuraveis, noPrazo } = calcularPontualidade(pedidos);
  if (mensuraveis === 0) return 0;
  return Math.round((noPrazo / mensuraveis) * 1000) / 10;
}