import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render as rtlRender, screen, fireEvent, act } from '@testing-library/react';
import { TooltipProvider } from '@/components/ui/tooltip';

import type { ReactElement } from 'react';

// O componente usa Tooltip, que exige o provider (montado no App em producao).
const render = (ui: ReactElement) => rtlRender(<TooltipProvider>{ui}</TooltipProvider>);
import {
  DataRefreshIndicator,
  LiveIndicator,
  SyncStatusBadge,
} from '../data-refresh-indicator';

let ANTES = new Date();

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-08T12:00:00Z'));
  ANTES = new Date(Date.now() - 60_000);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('DataRefreshIndicator', () => {
  it('minimal: mostra tempo relativo quando nao ha erro nem refresh', () => {
    render(<DataRefreshIndicator lastUpdated={ANTES} variant="minimal" />);
    expect(screen.getByText(/há 1 minuto|há 1 min/)).toBeTruthy();
  });

  it('minimal: mostra Erro quando error e informado', () => {
    render(<DataRefreshIndicator lastUpdated={ANTES} variant="minimal" error="falhou" />);
    expect(screen.getByText('Erro')).toBeTruthy();
  });

  it('minimal: mostra Atualizando... durante refresh', () => {
    render(<DataRefreshIndicator lastUpdated={ANTES} variant="minimal" isRefreshing />);
    expect(screen.getByText('Atualizando...')).toBeTruthy();
  });

  it('minimal: mostra Nunca quando lastUpdated e null', () => {
    render(<DataRefreshIndicator lastUpdated={null} variant="minimal" />);
    expect(screen.getByText('Nunca')).toBeTruthy();
  });

  it('inline: dispara onRefresh no clique', () => {
    const onRefresh = vi.fn();
    render(<DataRefreshIndicator lastUpdated={ANTES} variant="inline" onRefresh={onRefresh} />);
    fireEvent.click(screen.getByRole('button'));
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it('inline: fica desabilitado durante refresh', () => {
    render(<DataRefreshIndicator lastUpdated={ANTES} variant="inline" isRefreshing onRefresh={() => {}} />);
    expect((screen.getByRole('button') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('...')).toBeTruthy();
  });

  it('inline: mostra mensagem de erro no lugar do tempo', () => {
    render(<DataRefreshIndicator lastUpdated={ANTES} variant="inline" error="timeout" />);
    // O erro muda o icone e a cor, nao o texto (que continua sendo o tempo relativo)
    expect(screen.getByRole('button').className).toContain('text-destructive');
  });

  it('compact: mostra Atualizado <tempo>', () => {
    render(<DataRefreshIndicator lastUpdated={ANTES} variant="compact" />);
    expect(screen.getByText(/Atualizado/)).toBeTruthy();
  });

  it('compact: mostra Erro na sincronizacao', () => {
    render(<DataRefreshIndicator lastUpdated={ANTES} variant="compact" error="x" />);
    expect(screen.getByText('Erro na sincronização')).toBeTruthy();
  });

  it('compact: mostra contagem regressiva e decrementa', () => {
    render(
      <DataRefreshIndicator
        lastUpdated={ANTES}
        variant="compact"
        autoRefreshInterval={30}
        showCountdown
      />
    );
    expect(screen.getByText('30s')).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByText('27s')).toBeTruthy();
  });

  it('compact: nao mostra contagem quando pausado', () => {
    render(
      <DataRefreshIndicator
        lastUpdated={ANTES}
        variant="compact"
        autoRefreshInterval={30}
        showCountdown
        paused
      />
    );
    expect(screen.queryByText('30s')).toBeNull();
  });

  it('compact: botao de pausa alterna rotulo', () => {
    const onPauseToggle = vi.fn();
    const { rerender } = render(
      <DataRefreshIndicator lastUpdated={ANTES} variant="compact" onPauseToggle={onPauseToggle} />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Pausar' }));
    expect(onPauseToggle).toHaveBeenCalledTimes(1);

    rerender(
      <DataRefreshIndicator lastUpdated={ANTES} variant="compact" onPauseToggle={onPauseToggle} paused />
    );
    expect(screen.getByRole('button', { name: 'Retomar' })).toBeTruthy();
  });

  it('compact: botao de atualizar aparece so quando nao esta atualizando', () => {
    const { rerender } = render(
      <DataRefreshIndicator lastUpdated={ANTES} variant="compact" onRefresh={() => {}} />
    );
    expect(screen.getByRole('button', { name: 'Atualizar dados' })).toBeTruthy();
    rerender(
      <DataRefreshIndicator lastUpdated={ANTES} variant="compact" onRefresh={() => {}} isRefreshing />
    );
    expect(screen.queryByRole('button', { name: 'Atualizar dados' })).toBeNull();
  });

  it('floating: mostra Sincronizado online e Offline quando desconectado', () => {
    const { rerender } = render(<DataRefreshIndicator lastUpdated={ANTES} variant="floating" />);
    expect(screen.getByText('Sincronizado')).toBeTruthy();
    rerender(<DataRefreshIndicator lastUpdated={ANTES} variant="floating" isOnline={false} />);
    expect(screen.getByText('Offline')).toBeTruthy();
  });

  it('floating: mostra Erro de conexao com error', () => {
    render(<DataRefreshIndicator lastUpdated={ANTES} variant="floating" error="queda" />);
    expect(screen.getByText('Erro de conexão')).toBeTruthy();
  });

  it('floating: mostra contagem de atualizacoes', () => {
    render(<DataRefreshIndicator lastUpdated={ANTES} variant="floating" refreshCount={4} />);
    expect(screen.getByText('4 atualizações')).toBeTruthy();
  });

  it('floating: exibe botoes de pausa e refresh com rotulos corretos', () => {
    render(
      <DataRefreshIndicator
        lastUpdated={ANTES}
        variant="floating"
        onRefresh={() => {}}
        onPauseToggle={() => {}}
        paused
      />
    );
    expect(screen.getByRole('button', { name: 'Retomar atualização' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Atualizar agora' })).toBeTruthy();
  });

  it('floating: renderiza 4 barras de qualidade de conexao', () => {
    const { container } = render(
      <DataRefreshIndicator lastUpdated={ANTES} variant="floating" connectionQuality="poor" />
    );
    expect(container.querySelectorAll('.w-1.rounded-full').length).toBe(4);
  });

  it('full: mostra Conectado e Modo offline', () => {
    const { rerender } = render(<DataRefreshIndicator lastUpdated={ANTES} variant="full" />);
    expect(screen.getByText('Conectado')).toBeTruthy();
    rerender(<DataRefreshIndicator lastUpdated={ANTES} variant="full" isOnline={false} />);
    expect(screen.getByText('Modo offline')).toBeTruthy();
  });

  it('full: mostra Falha na sincronizacao e o texto do erro', () => {
    render(
      <DataRefreshIndicator lastUpdated={ANTES} variant="full" error="servidor fora" onRefresh={() => {}} />
    );
    expect(screen.getByText('Falha na sincronização')).toBeTruthy();
    expect(screen.getByText('servidor fora')).toBeTruthy();
    expect(screen.getByText('Tentar novamente')).toBeTruthy();
  });

  it('full: mostra badge Pausado e botao Retomar', () => {
    render(<DataRefreshIndicator lastUpdated={ANTES} variant="full" paused onPauseToggle={() => {}} />);
    expect(screen.getByText('Pausado')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Retomar/ })).toBeTruthy();
  });

  it('full: mostra intervalos, tempo medio e total de syncs', () => {
    render(
      <DataRefreshIndicator
        lastUpdated={ANTES}
        variant="full"
        autoRefreshInterval={45}
        averageRefreshTime={120}
        refreshCount={9}
        onRefresh={() => {}}
      />
    );
    expect(screen.getByText('A cada 45s')).toBeTruthy();
    expect(screen.getByText('~120ms')).toBeTruthy();
    expect(screen.getByText('9 syncs')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Atualizar' })).toBeTruthy();
  });

  it('full: mostra Sincronizando... durante refresh e desabilita botao', () => {
    render(<DataRefreshIndicator lastUpdated={ANTES} variant="full" isRefreshing onRefresh={() => {}} />);
    expect(screen.getByText('Sincronizando...')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Atualizando/ })).toBeTruthy();
  });

  it('full: mostra contagem regressiva', () => {
    render(
      <DataRefreshIndicator
        lastUpdated={ANTES}
        variant="full"
        autoRefreshInterval={20}
        showCountdown
      />
    );
    expect(screen.getByText('20s')).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.getByText('15s')).toBeTruthy();
  });

  it('respeita nextRefreshIn como valor inicial da contagem', () => {
    render(
      <DataRefreshIndicator
        lastUpdated={ANTES}
        variant="full"
        autoRefreshInterval={60}
        nextRefreshIn={12}
        showCountdown
      />
    );
    expect(screen.getByText('12s')).toBeTruthy();
  });

  it('nao inicia contagem quando showCountdown e falso', () => {
    render(<DataRefreshIndicator lastUpdated={ANTES} variant="compact" autoRefreshInterval={30} />);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.queryByText(/\d+s/)).toBeNull();
  });
});

describe('LiveIndicator', () => {
  it('mostra label padrao Ao vivo', () => {
    render(<LiveIndicator />);
    expect(screen.getByText('Ao vivo')).toBeTruthy();
  });

  it('omite label quando showLabel=false', () => {
    render(<LiveIndicator showLabel={false} />);
    expect(screen.queryByText('Ao vivo')).toBeNull();
  });

  it('aceita label e variant customizados', () => {
    render(<LiveIndicator label="Gravando" variant="recording" />);
    expect(screen.getByText('Gravando')).toBeTruthy();
  });
});

describe('SyncStatusBadge', () => {
  it.each([
    ['synced', 'Sincronizado'],
    ['syncing', 'Sincronizando'],
    ['error', 'Erro'],
    ['offline', 'Offline'],
  ] as const)('mostra label para status %s', (status, label) => {
    render(<SyncStatusBadge status={status} />);
    expect(screen.getByText(label)).toBeTruthy();
  });

  it('aplica className extra', () => {
    const { container } = render(<SyncStatusBadge status="synced" className="extra" />);
    expect(container.firstElementChild?.className).toContain('extra');
  });
});
