/**
 * WCAG 1.4.3: a acao de swipe `warning` pintava texto BRANCO sobre bg-warning
 * (38 92% 50%) — 2,14:1, menos da metade dos 4,5:1 exigidos. E a acao "Remover"
 * do motorista em whitelist (useDriversPageController.tsx:370), entao a pessoa
 * confirmava uma remocao sem conseguir ler o rotulo.
 *
 * O token warning-foreground (preto) ja existia e o repo ja o pareia com o mesmo
 * fundo em micro-interactions.tsx:404: 9,82:1.
 */
import { describe, it, expect, vi } from 'vitest';
import { createSwipeAction } from '../swipeable-list';

const acao = (v: 'primary' | 'success' | 'warning' | 'destructive' | 'info') =>
  createSwipeAction('remove', 'Remover', null, v, vi.fn());

describe('createSwipeAction — contraste do rotulo', () => {
  it('a acao warning nao usa texto branco', () => {
    const a = acao('warning');
    expect(a.bgColor).toBe('bg-warning');
    expect(a.color).not.toBe('text-white');
    expect(a.color).toBe('text-warning-foreground');
  });

  it('as demais variantes seguem como estavam', () => {
    // Nao alargar escopo: destructive 5,24:1 e success 4,58:1 passam em 1.4.3.
    for (const v of ['primary', 'success', 'destructive', 'info'] as const) {
      expect(acao(v).color).toBe('text-white');
    }
  });

  it('o rotulo e a acao continuam chegando intactos', () => {
    const onAction = vi.fn();
    const a = createSwipeAction('remove', 'Remover', null, 'warning', onAction);
    expect(a.id).toBe('remove');
    expect(a.label).toBe('Remover');
    a.onAction();
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});
