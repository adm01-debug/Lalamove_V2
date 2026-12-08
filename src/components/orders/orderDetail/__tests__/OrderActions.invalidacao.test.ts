import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const fonte = readFileSync(
  resolve(process.cwd(), 'src/components/orders/orderDetail/OrderActions.tsx'),
  'utf8',
);

/** Cada bloco `onSuccess: (...) => { ... }` do arquivo. */
function blocosOnSuccess(src: string): string[] {
  const blocos: string[] = [];
  let i = 0;
  while ((i = src.indexOf('onSuccess:', i)) !== -1) {
    const inicio = src.indexOf('{', i);
    if (inicio === -1) break;
    let prof = 0;
    let fim = inicio;
    for (let j = inicio; j < src.length; j++) {
      if (src[j] === '{') prof++;
      else if (src[j] === '}') {
        prof--;
        if (prof === 0) {
          fim = j;
          break;
        }
      }
    }
    blocos.push(src.slice(inicio, fim + 1));
    i = fim + 1;
  }
  return blocos;
}

describe('etapa 78 — mutations de pedido invalidam as queries certas', () => {
  it('toda mutation de sucesso invalida o pedido (lista, detalhe, historico)', () => {
    const blocos = blocosOnSuccess(fonte);
    expect(blocos.length).toBeGreaterThanOrEqual(3);
    for (const b of blocos) {
      expect(b).toContain('invalidarPedido(');
    }
  });

  it('usa a funcao unica em vez de repetir chaves dentro de cada onSuccess', () => {
    // 3 chamadas dentro dos onSuccess + a definicao do helper (`= useCallback`)
    expect((fonte.match(/invalidarPedido\(/g) ?? []).length).toBe(3);
    expect(fonte).toContain('const invalidarPedido = useCallback(');
    // as chaves cruas aparecem so na definicao do helper
    const helper = fonte.slice(fonte.indexOf('const invalidarPedido'), fonte.indexOf('[queryClient],'));
    expect(helper).toContain("qk.recentOrders.all()");
    expect(helper).toContain("qk.orders.all()");
    expect(helper).toContain("['llm', 'order', orderId]");
    expect(helper).toContain("['order-status-history', orderId]");
    expect(fonte.split("qk.recentOrders.all()").length - 1).toBe(1);
  });

  it('recebe o orderId das variaveis da mutation, nao do estado do modal', () => {
    expect(fonte).toContain('onSuccess: (_data, vars) =>');
    expect(fonte).toContain('invalidarPedido(vars.orderId)');
    expect(fonte).not.toContain('invalidarPedido(order.id)');
  });
});
