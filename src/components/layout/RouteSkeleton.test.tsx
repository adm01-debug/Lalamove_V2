import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { RouteSkeleton } from './RouteSkeleton';
import { tipoDeEsqueleto } from './route-skeleton-tipos';

describe('RouteSkeleton (item 481)', () => {
  it.each([
    ['/', 'painel'],
    ['/orders', 'lista'],
    ['/drivers', 'lista'],
    ['/settings', 'formulario'],
    ['/live-map', 'mapa'],
    ['/rota-nova-desconhecida', 'painel'],
  ] as const)('%s usa esqueleto %s', (rota, tipo) => {
    expect(tipoDeEsqueleto(rota)).toBe(tipo);
  });

  it('tem um unico status acessivel e o corpo do esqueleto fica escondido dos leitores de tela', () => {
    const { container } = render(<RouteSkeleton pathname="/orders" />);
    const status = screen.getByRole('status');
    expect(status.getAttribute('data-esqueleto')).toBe('lista');
    expect(status.getAttribute('aria-busy')).toBe('true');
    expect(container.querySelector('[aria-hidden="true"]')).toBeTruthy();
    expect(screen.getByText('Carregando a tela...')).toBeTruthy();
  });

  it('nao estoura o conteudo principal enquanto carrega (axe scrollable-region-focusable)', () => {
    const { container } = render(<RouteSkeleton pathname="/live-map" />);
    const status = screen.getByRole('status');
    // O status fica em um layer absoluto: nao empurra a altura do `<main>`.
    expect(status.className).toContain('absolute');
    expect(status.className).toContain('overflow-hidden');
    expect(container.firstElementChild?.className).toContain('relative');
  });

  it('telas de lista e de painel nao mostram o mesmo esqueleto', () => {
    const { container: a } = render(<RouteSkeleton pathname="/orders" />);
    const { container: b } = render(<RouteSkeleton pathname="/" />);
    expect(a.innerHTML).not.toBe(b.innerHTML);
  });
});
