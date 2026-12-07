import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { renderHook } from '@testing-library/react';
import { PullToRefresh, usePullToRefresh } from '../pull-to-refresh';

const tocar = (el: Element, tipo: 'touchStart' | 'touchMove' | 'touchEnd', clientY = 0) =>
  fireEvent[tipo](el, { touches: [{ clientY }], changedTouches: [{ clientY }] });

describe('PullToRefresh', () => {
  it('renderiza o conteudo', () => {
    render(
      <PullToRefresh onRefresh={async () => {}}>
        <span>lista de pedidos</span>
      </PullToRefresh>
    );
    expect(screen.getByText('lista de pedidos')).toBeTruthy();
  });

  it('nao mostra indicador antes de puxar', () => {
    const { container } = render(
      <PullToRefresh onRefresh={async () => {}}>
        <span>conteudo</span>
      </PullToRefresh>
    );
    expect(screen.queryByText('Puxe para atualizar')).toBeNull();
    expect(container.querySelector('.touch-pan-y')).toBeTruthy();
  });

  it('mostra texto de puxar ao iniciar o gesto', () => {
    const { container } = render(
      <PullToRefresh onRefresh={async () => {}}>
        <span>conteudo</span>
      </PullToRefresh>
    );
    const alvo = container.querySelector('.touch-pan-y') as HTMLElement;
    act(() => {
      tocar(alvo, 'touchStart', 100);
    });
    expect(screen.getByText('Puxe para atualizar')).toBeTruthy();
  });

  it('mostra texto de soltar quando passa do limite', () => {
    const { container } = render(
      <PullToRefresh onRefresh={async () => {}} threshold={40}>
        <span>conteudo</span>
      </PullToRefresh>
    );
    const alvo = container.querySelector('.touch-pan-y') as HTMLElement;
    act(() => {
      tocar(alvo, 'touchStart', 10);
    });
    act(() => {
      tocar(alvo, 'touchMove', 150);
    });
    expect(screen.getByText('Solte para atualizar')).toBeTruthy();
  });

  it('dispara onRefresh quando solta acima do limite', async () => {
    const onRefresh = vi.fn(async () => {});
    const { container } = render(
      <PullToRefresh onRefresh={onRefresh} threshold={40}>
        <span>conteudo</span>
      </PullToRefresh>
    );
    const alvo = container.querySelector('.touch-pan-y') as HTMLElement;
    act(() => {
      tocar(alvo, 'touchStart', 10);
    });
    act(() => {
      tocar(alvo, 'touchMove', 200);
    });
    await act(async () => {
      tocar(alvo, 'touchEnd', 200);
    });
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it('nao dispara onRefresh quando solta antes do limite', async () => {
    const onRefresh = vi.fn(async () => {});
    const { container } = render(
      <PullToRefresh onRefresh={onRefresh} threshold={200}>
        <span>conteudo</span>
      </PullToRefresh>
    );
    const alvo = container.querySelector('.touch-pan-y') as HTMLElement;
    act(() => {
      tocar(alvo, 'touchStart', 10);
    });
    act(() => {
      tocar(alvo, 'touchMove', 50);
    });
    await act(async () => {
      tocar(alvo, 'touchEnd', 50);
    });
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it('nao dispara onRefresh quando disabled', async () => {
    const onRefresh = vi.fn(async () => {});
    const { container } = render(
      <PullToRefresh onRefresh={onRefresh} threshold={40} disabled>
        <span>conteudo</span>
      </PullToRefresh>
    );
    const alvo = container.querySelector('.touch-pan-y') as HTMLElement;
    act(() => {
      tocar(alvo, 'touchStart', 10);
    });
    act(() => {
      tocar(alvo, 'touchMove', 200);
    });
    await act(async () => {
      tocar(alvo, 'touchEnd', 200);
    });
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it('usa textos customizados', () => {
    const { container } = render(
      <PullToRefresh onRefresh={async () => {}} pullText="Arraste para baixo">
        <span>conteudo</span>
      </PullToRefresh>
    );
    const alvo = container.querySelector('.touch-pan-y') as HTMLElement;
    act(() => {
      tocar(alvo, 'touchStart', 100);
    });
    expect(screen.getByText('Arraste para baixo')).toBeTruthy();
  });

  it('ignora touchMove quando o gesto nao comecou', () => {
    const { container } = render(
      <PullToRefresh onRefresh={async () => {}} threshold={40}>
        <span>conteudo</span>
      </PullToRefresh>
    );
    const alvo = container.querySelector('.touch-pan-y') as HTMLElement;
    act(() => {
      tocar(alvo, 'touchMove', 200);
    });
    expect(screen.queryByText('Solte para atualizar')).toBeNull();
  });

  it('aplica className no container', () => {
    const { container } = render(
      <PullToRefresh onRefresh={async () => {}} className="minha-lista">
        <span>conteudo</span>
      </PullToRefresh>
    );
    expect(container.querySelector('.touch-pan-y')?.className).toContain('minha-lista');
  });
});

describe('usePullToRefresh', () => {
  it('comeca sem refresh e sem data', () => {
    const { result } = renderHook(() => usePullToRefresh(async () => {}));
    expect(result.current.isRefreshing).toBe(false);
    expect(result.current.lastRefreshed).toBeNull();
  });

  it('marca refreshing durante a execucao e grava a data ao final', async () => {
    let resolver: (() => void) | null = null;
    const refreshFn = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolver = resolve;
        })
    );
    const { result } = renderHook(() => usePullToRefresh(refreshFn));

    let promessa: Promise<void> = Promise.resolve();
    await act(async () => {
      promessa = result.current.onRefresh();
    });
    expect(result.current.isRefreshing).toBe(true);

    await act(async () => {
      resolver?.();
      await promessa;
    });
    expect(result.current.isRefreshing).toBe(false);
    expect(result.current.lastRefreshed).toBeInstanceOf(Date);
  });

  it('limpa refreshing quando a funcao falha', async () => {
    const { result } = renderHook(() =>
      usePullToRefresh(async () => {
        throw new Error('rede');
      })
    );
    await act(async () => {
      await expect(result.current.onRefresh()).rejects.toThrow('rede');
    });
    expect(result.current.isRefreshing).toBe(false);
    expect(result.current.lastRefreshed).toBeNull();
  });
});
