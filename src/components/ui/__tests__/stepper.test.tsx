import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { Stepper } from '@/components/ui/stepper';

/**
 * UX-118: o wizard precisa mostrar em que etapa o usuario esta. Este componente
 * e o alvo do leitor de tela, entao o que importa e `aria-current="step"` no
 * passo atual e a marca dos anteriores.
 */
const ETAPAS = [
  { id: 'dados', rotulo: 'Dados' },
  { id: 'cotacao', rotulo: 'Cotação' },
  { id: 'pedido', rotulo: 'Pedido' },
];

describe('Stepper (UX-118)', () => {
  it('marca a etapa atual com aria-current=step', () => {
    const { container } = render(<Stepper etapas={ETAPAS} atual="cotacao" />);
    const atual = container.querySelector('[aria-current="step"]');
    expect(atual).toBeTruthy();
    expect(atual?.getAttribute('data-estado')).toBe('atual');
    expect(atual?.textContent).toContain('Cotação');
  });

  it('marca as etapas anteriores como concluidas e as seguintes como pendentes', () => {
    const { container } = render(<Stepper etapas={ETAPAS} atual="cotacao" />);
    const estados = Array.from(container.querySelectorAll('li')).map((li) => li.getAttribute('data-estado'));
    expect(estados).toEqual(['concluida', 'atual', 'pendente']);
  });

  it('tem nome acessivel proprio por padrao', () => {
    const { container } = render(<Stepper etapas={ETAPAS} atual="dados" />);
    expect(container.querySelector('ol')?.getAttribute('aria-label')).toBe('Etapas');
  });
});
