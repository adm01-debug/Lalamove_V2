import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, renderHook, screen } from '@testing-library/react';
import { ConfirmarDescarte } from '../confirmar-descarte';
import { useGuardDeSaida } from '@/hooks/useDirtyTracker';

describe('ConfirmarDescarte (UX-127)', () => {
  it('mostra titulo, descricao e as duas saidas', () => {
    render(
      <ConfirmarDescarte
        open
        onOpenChange={vi.fn()}
        onDescartar={vi.fn()}
        titulo="Descartar este pedido?"
        descricao="Os dados serao perdidos."
      />,
    );
    expect(screen.getByText('Descartar este pedido?')).toBeTruthy();
    expect(screen.getByText('Os dados serao perdidos.')).toBeTruthy();
    expect(screen.getByRole('button', { name: /continuar editando/i })).toBeTruthy();
  });

  it('descartar chama onDescartar uma vez', () => {
    const onDescartar = vi.fn();
    render(<ConfirmarDescarte open onOpenChange={vi.fn()} onDescartar={onDescartar} />);
    fireEvent.click(screen.getByRole('button', { name: /^descartar$/i }));
    expect(onDescartar).toHaveBeenCalledTimes(1);
  });

  it('continuar editando pede para fechar o alerta sem descartar', () => {
    const onDescartar = vi.fn();
    const onOpenChange = vi.fn();
    render(<ConfirmarDescarte open onOpenChange={onOpenChange} onDescartar={onDescartar} />);
    fireEvent.click(screen.getByRole('button', { name: /continuar editando/i }));
    expect(onDescartar).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalled();
  });
});

describe('useGuardDeSaida (UX-126)', () => {
  it('bloqueia o beforeunload enquanto houver dado nao salvo', () => {
    renderHook(() => useGuardDeSaida(true));
    const evento = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(evento);
    expect(evento.defaultPrevented).toBe(true);
  });

  it('sem dado nao intercepta o beforeunload', () => {
    renderHook(() => useGuardDeSaida(false));
    const evento = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(evento);
    expect(evento.defaultPrevented).toBe(false);
  });

  it('remove o listener ao desmontar', () => {
    const { unmount } = renderHook(() => useGuardDeSaida(true));
    unmount();
    const evento = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(evento);
    expect(evento.defaultPrevented).toBe(false);
  });
});
