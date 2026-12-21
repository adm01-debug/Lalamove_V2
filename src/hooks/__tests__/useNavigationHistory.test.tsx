import { beforeEach, describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { NavigationHistoryProvider } from '@/hooks/navegacaoProviders';
import { useNavigationHistory } from '@/hooks/navegacao';
import { destinoDeVoltar } from '@/routes/route-config';

function Sonda() {
  const [previous, historico] = useNavigationHistory();
  const navigate = useNavigate();
  return (
    <div>
      <span data-testid="previous">{previous ?? 'nenhum'}</span>
      <span data-testid="historico">{historico.join('|')}</span>
      <button type="button" onClick={() => navigate('/orders')}>ir-pedidos</button>
      <button type="button" onClick={() => navigate('/orders?status=pendente&page=2')}>ir-pedidos-filtrados</button>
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
  beforeEach(() => window.sessionStorage.clear());

  it('empilha as rotas visitadas e expoe a anterior', () => {
    montar('/');
    expect(screen.getByTestId('previous').textContent).toBe('nenhum');
    expect(screen.getByTestId('previous').textContent).toBe('nenhum');

    act(() => screen.getByText('ir-pedidos').click());
    expect(screen.getByTestId('historico').textContent).toBe('/|/orders');
    expect(screen.getByTestId('previous').textContent).toBe('/');
    expect(screen.getByTestId('previous').textContent).toBe('/');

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
    expect(screen.getByTestId('previous').textContent).toBe('nenhum');
  });

  it('UX-034: guarda a URL com filtros para o Voltar devolver a mesma consulta', () => {
    montar('/');
    act(() => screen.getByText('ir-pedidos-filtrados').click());
    expect(screen.getByTestId('historico').textContent).toBe('/|/orders?status=pendente&page=2');
  });

  it('UX-013: sobrevive a recarga da pagina dentro da aba', () => {
    const primeira = montar('/');
    act(() => screen.getByText('ir-pedidos').click());
    primeira.unmount();

    montar('/orders');
    expect(screen.getByTestId('historico').textContent).toBe('/|/orders');
    expect(screen.getByTestId('previous').textContent).toBe('/');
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

  it('item 470: tela sem pai aberta por link direto volta para a primeira tela da secao', () => {
    expect(destinoDeVoltar('/incidents', null)).toBe('/approvals');
    expect(destinoDeVoltar('/incidents', '/incidents')).toBe('/approvals');
    expect(destinoDeVoltar('/webhooks', '/webhooks')).toBe('/');
  });

  it('nao devolve caminho inexistente para rota publica', () => {
    expect(destinoDeVoltar('/login', null)).toBe('/');
  });

  it('UX-034: mesma tela com outros filtros nao vira destino de Voltar', () => {
    expect(destinoDeVoltar('/orders', '/orders?status=pendente')).toBe('/');
  });

  it('UX-034: Voltar devolve a URL anterior com os filtros aplicados', () => {
    expect(destinoDeVoltar('/orders', '/dashboard?periodo=7d')).toBe('/dashboard?periodo=7d');
  });
});