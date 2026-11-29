import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';

/**
 * Regra da etapa 132 (M-053): pedido encerrado nao gera alerta de motorista.
 * Espelha o filtro de `index.ts`, que roda antes de qualquer criacao de alerta.
 */
const ENCERRADOS = ['COMPLETED', 'CANCELLED', 'CANCELED', 'REJECTED', 'EXPIRED', 'DELIVERED'];

function pedidoVivo(status: unknown): boolean {
  return !ENCERRADOS.includes(String(status ?? '').toUpperCase());
}

Deno.test('pedido concluido, cancelado, rejeitado ou expirado nao gera alerta', () => {
  for (const status of ENCERRADOS) {
    assertEquals(pedidoVivo(status), false, status);
    assertEquals(pedidoVivo(status.toLowerCase()), false, status);
  }
});

Deno.test('pedido em andamento continua gerando alerta', () => {
  for (const status of ['ON_GOING', 'PICKED_UP', 'ASSIGNING_DRIVER', 'PENDING', 'DRIVER_ASSIGNED', null]) {
    assertEquals(pedidoVivo(status), true, String(status));
  }
});
