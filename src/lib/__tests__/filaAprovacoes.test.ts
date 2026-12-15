import { describe, expect, it } from 'vitest';
import { proximoDaFila } from '@/lib/filaAprovacoes';

/**
 * UX-132: quem assume o lugar do item decidido na fila de aprovacao. A pagina
 * recarrega deslocada, entao o "proximo" tem que ser o que cai no mesmo indice.
 */
const fila = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

describe('proximoDaFila (UX-132)', () => {
  it('decidir o primeiro leva ao segundo', () => {
    expect(proximoDaFila(fila, 'a')?.id).toBe('b');
  });

  it('decidir o do meio leva ao que ocupa o lugar dele', () => {
    expect(proximoDaFila(fila, 'b')?.id).toBe('c');
  });

  it('decidir o ultimo recua para o anterior', () => {
    expect(proximoDaFila(fila, 'c')?.id).toBe('b');
  });

  it('fila de um item so fica sem foco depois da decisao', () => {
    expect(proximoDaFila([{ id: 'a' }], 'a')).toBeNull();
  });

  it('id que nao esta na lista devolve o primeiro', () => {
    expect(proximoDaFila(fila, 'zzz')?.id).toBe('a');
  });

  it('fila vazia nao quebra', () => {
    expect(proximoDaFila([], 'a')).toBeNull();
  });
});
