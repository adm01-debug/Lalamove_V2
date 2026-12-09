import { describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { NavigationHistoryProvider } from '@/hooks/NavigationHistoryProvider';
import { destinoDeVoltar, useNavigationHistory } from '@/hooks/navigationHistory';

function Sonda() {
  const { previous, canGoBack, historico } = useNavigationHistory();
  const navigate = useNavigate();
  return (
    <div>
      <span data-testid="previous">{previous ?? 'nenhum'}</span>
      <span data-testid="canGoBack">{String(canGoBack)}</span>
      <span data-testid="historico">{historico.join('|')}</span>
      <button type="button" onClick={() => navigate('/orders')}>ir-pedidos</button>
      <button type="button" onClick={() => navigate('/reports/advanced')}>ir-relatorio</button>
      <button type="button" onClick={() => navigate('/dashboard', { replace: true })}>ir-replace</button>
    </div>
  );
}

function montar(rotaInicial: string) {
  return render(
    <MemoryRouter initialEntries={[rotaInicial]}>
      <NavigationHistoryProvider>
        <Sonda />
      </NavigationHistoryProvider>
    </MemoryRouter>,
  );
}

describe('useNavigationHistory (UX-012 / UX-021)', () => {
  it('empilha as rotas visitadas e expoe a anterior', () => {
    montar('/');
    expect(screen.getByTestId('previous').textContent).toBe('nenhum');
    expect(screen.getByTestId('canGoBack').textContent).toBe('false');

    act(() => screen.getByText('ir-pedidos').click());
    expect(screen.getByTestId('historico').textContent).toBe('/|/orders');
    expect(screen.getByTestId('previous').textContent).toBe('/');
    expect(screen.getByTestId('canGoBack').textContent).toBe('true');

    act(() => screen.getByText('ir-relatorio').click());
    expect(screen.getByTestId('historico').textContent).toBe('/|/orders|/reports/advanced');
    expect(screen.getByTestId('previous').textContent).toBe('/orders');
  });

  it('REPLACE troca a tela atual sem criar nivel novo', () => {
    montar('/');
    act(() => screen.getByText('ir-pedidos').click());
    act(() => screen.getByText('ir-replace').click());
    expect(screen.getByTestId('historico').textContent).toBe('/|/dashboard');
    expect(screen.getByTestId('previous').textContent).toBe('/');
  });

  it('ignora navegacao repetida para a mesma rota', () => {
    montar('/dashboard');
    act(() => screen.getByText('ir-replace').click());
    expect(screen.getByTestId('historico').textContent).toBe('/dashboard');
    expect(screen.getByTestId('canGoBack').textContent).toBe('false');
  });

  it('fora do provider devolve estado vazio em vez de quebrar', () => {
    render(<Sonda />, { wrapper: MemoryRouter });
    expect(screen.getByTestId('previous').textContent).toBe('nenhum');
    expect(screen.getByTestId('historico').textContent).toBe('');
  });
});

describe('destinoDeVoltar (U1)', () => {
  it('sobe para o pai declarado no route-config', () => {
    expect(destinoDeVoltar('/reports/advanced', '/orders')).toBe('/reports');
  });

  it('usa a rota anterior quando nao ha pai', () => {
    expect(destinoDeVoltar('/orders', '/dashboard')).toBe('/dashboard');
  });

  it('vai para o inicio quando a tela foi aberta por link direto', () => {
    expect(destinoDeVoltar('/orders', null)).toBe('/');
    expect(destinoDeVoltar('/orders', '/orders')).toBe('/');
  });

  it('nao devolve caminho inexistente para rota publica', () => {
    expect(destinoDeVoltar('/login', null)).toBe('/');
  });
});