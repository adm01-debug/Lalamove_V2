import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';


vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: vi.fn(),
    functions: { invoke: vi.fn() },
  },
}));

import { supabase } from '@/integrations/supabase/client';
import { useLoginLockout } from '../useLoginLockout';

describe('useLoginLockout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Por padrão a edge login-guard não está publicada: os testes existentes
    // seguem pelo caminho direto da RPC (comportamento anterior preservado).
    // `reset` e não só `clearAllMocks`: o teste de 150 tentativas troca por
    // um mockImplementation que sobrevive ao clear.
    (supabase.functions.invoke as ReturnType<typeof vi.fn>).mockReset();
    (supabase.rpc as ReturnType<typeof vi.fn>).mockReset();
    (supabase.functions.invoke as ReturnType<typeof vi.fn>).mockResolvedValue({
      data: null,
      error: { message: 'Failed to send a request to the Edge Function' },
    });
  });

  it('deve mapear checkLockout corretamente', async () => {
    const rpcMock = supabase.rpc as ReturnType<typeof vi.fn>;
    rpcMock.mockResolvedValue({
      data: [{ is_locked: true, remaining_seconds: 90, attempt_count: 4 }],
      error: null,
    });

    const { result } = renderHook(() => useLoginLockout());

    let status: Awaited<ReturnType<typeof result.current.checkLockout>> | undefined;
    await act(async () => {
      status = await result.current.checkLockout('user@test.com');
    });

    expect(status).toEqual({ isLocked: true, remainingSeconds: 90, attemptCount: 4 });
    expect(result.current.lockoutStatus).toEqual({ isLocked: true, remainingSeconds: 90, attemptCount: 4 });
  });

  it('deve retornar fallback no erro de checkLockout', async () => {
    const rpcMock = supabase.rpc as ReturnType<typeof vi.fn>;
    rpcMock.mockResolvedValue({ data: null, error: { message: 'db_error' } });

    const { result } = renderHook(() => useLoginLockout());

    let status: Awaited<ReturnType<typeof result.current.checkLockout>> | undefined;
    await act(async () => {
      status = await result.current.checkLockout('user@test.com');
    });

    expect(status).toEqual({ isLocked: false, remainingSeconds: 0, attemptCount: 0 });
  });

  it('deve mapear recordFailedAttempt corretamente', async () => {
    const rpcMock = supabase.rpc as ReturnType<typeof vi.fn>;
    rpcMock.mockResolvedValue({
      data: [{ is_locked: true, lockout_seconds: 300, attempt_count: 5 }],
      error: null,
    });

    const { result } = renderHook(() => useLoginLockout());

    let status: Awaited<ReturnType<typeof result.current.recordFailedAttempt>> | undefined;
    await act(async () => {
      status = await result.current.recordFailedAttempt('user@test.com');
    });

    expect(status).toEqual({ isLocked: true, remainingSeconds: 300, attemptCount: 5 });
    expect(result.current.lockoutStatus.attemptCount).toBe(5);
  });

  it('deve limpar tentativas e resetar estado', async () => {
    const invoke = supabase.functions.invoke as ReturnType<typeof vi.fn>;
    invoke.mockResolvedValue({ data: { is_locked: false }, error: null });
    const rpcMock = supabase.rpc as ReturnType<typeof vi.fn>;
    rpcMock.mockResolvedValueOnce({
      data: [{ is_locked: false, lockout_seconds: 0, attempt_count: 3 }],
      error: null,
    });

    const { result } = renderHook(() => useLoginLockout());

    await act(async () => {
      await result.current.recordFailedAttempt('user@test.com');
      await result.current.clearAttempts('user@test.com');
    });

    expect(result.current.lockoutStatus).toEqual({ isLocked: false, remainingSeconds: 0, attemptCount: 0 });
  });

  it('deve formatar tempo restante corretamente (cenários base)', () => {
    const { result } = renderHook(() => useLoginLockout());

    expect(result.current.formatRemainingTime(1)).toBe('1 segundo');
    expect(result.current.formatRemainingTime(2)).toBe('2 segundos');
    expect(result.current.formatRemainingTime(59)).toBe('59 segundos');
    expect(result.current.formatRemainingTime(60)).toBe('1 minuto');
    expect(result.current.formatRemainingTime(61)).toBe('2 minutos');
    expect(result.current.formatRemainingTime(120)).toBe('2 minutos');
  });

  it('deve simular 600 cenários de formatação sem falhar', () => {
    const { result } = renderHook(() => useLoginLockout());

    for (let seconds = 1; seconds <= 600; seconds++) {
      const formatted = result.current.formatRemainingTime(seconds);
      expect(formatted.length).toBeGreaterThan(0);
      if (seconds < 60) {
        expect(formatted.includes('segundo')).toBe(true);
      } else {
        expect(formatted.includes('minuto')).toBe(true);
      }
    }
  });

  it('deve simular 150 respostas progressivas de brute force', async () => {
    const invoke = supabase.functions.invoke as ReturnType<typeof vi.fn>;
    invoke.mockResolvedValue({ data: null, error: new Error('unavailable') });
    const rpcMock = supabase.rpc as ReturnType<typeof vi.fn>;

    rpcMock.mockImplementation((fn: string, params: { p_email: string }) => {
      const suffix = fn === "record_failed_login_v2"
        ? Number(params.p_email.split('+').pop() ?? '1')
        : 1;
      return Promise.resolve({
        data: [{
          is_locked: suffix >= 5,
          lockout_seconds: suffix >= 5 ? 300 : 0,
          attempt_count: suffix,
        }],
        error: null,
      });
    });

    const { result } = renderHook(() => useLoginLockout());

    for (let i = 1; i <= 150; i++) {
      await act(async () => {
        await result.current.recordFailedAttempt(`user+${i}`);
      });

      await vi.waitFor(() => {
        expect(result.current.lockoutStatus.attemptCount).toBe(i);
      });
    }

    expect(result.current.lockoutStatus.isLocked).toBe(true);
    expect(result.current.lockoutStatus.remainingSeconds).toBe(300);
  });
});


describe('useLoginLockout — etapa 123 (IP real via edge)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('usa a edge login-guard quando ela responde e nao chama a RPC do browser', async () => {
    const invoke = supabase.functions.invoke as ReturnType<typeof vi.fn>;
    invoke.mockResolvedValue({
      data: { is_locked: true, remaining_seconds: 120, attempt_count: 21 },
      error: null,
    });

    const { result } = renderHook(() => useLoginLockout());
    let status: Awaited<ReturnType<typeof result.current.checkLockout>> | undefined;
    await act(async () => {
      status = await result.current.checkLockout('user@test.com');
    });

    expect(status).toEqual({ isLocked: true, remainingSeconds: 120, attemptCount: 21 });
    expect(invoke).toHaveBeenCalledWith('login-guard', {
      body: { action: 'check', email: 'user@test.com' },
    });
    expect(supabase.rpc).not.toHaveBeenCalled();
  });

  it('manda o corpo sem IP: quem escolhe o IP e a edge, nunca o navegador', async () => {
    const invoke = supabase.functions.invoke as ReturnType<typeof vi.fn>;
    invoke.mockResolvedValue({
      data: { is_locked: false, lockout_seconds: 0, attempt_count: 1 },
      error: null,
    });

    const { result } = renderHook(() => useLoginLockout());
    await act(async () => {
      await result.current.recordFailedAttempt('user@test.com');
    });

    const body = invoke.mock.calls[0][1].body as Record<string, unknown>;
    expect(body).toEqual({ action: 'record', email: 'user@test.com' });
    expect(body).not.toHaveProperty('ip');
    expect(body).not.toHaveProperty('p_ip_address');
  });

  it('cai para a RPC direta quando a edge nao esta publicada', async () => {
    const invoke = supabase.functions.invoke as ReturnType<typeof vi.fn>;
    invoke.mockResolvedValue({ data: null, error: { message: 'not found' } });
    const rpc = supabase.rpc as ReturnType<typeof vi.fn>;
    rpc.mockResolvedValue({
      data: [{ is_locked: true, remaining_seconds: 45, attempt_count: 7 }],
      error: null,
    });

    const { result } = renderHook(() => useLoginLockout());
    let status: Awaited<ReturnType<typeof result.current.checkLockout>> | undefined;
    await act(async () => {
      status = await result.current.checkLockout('user@test.com');
    });

    expect(status).toEqual({ isLocked: true, remainingSeconds: 45, attemptCount: 7 });
    expect(rpc).toHaveBeenCalledWith('check_login_lockout_v2', { p_email: 'user@test.com' });
  });

  it('nao limpa tentativas duas vezes quando a edge responde', async () => {
    const invoke = supabase.functions.invoke as ReturnType<typeof vi.fn>;
    invoke.mockResolvedValue({ data: { is_locked: false }, error: null });
    const rpc = supabase.rpc as ReturnType<typeof vi.fn>;

    const { result } = renderHook(() => useLoginLockout());
    await act(async () => {
      await result.current.clearAttempts('user@test.com');
    });

    expect(invoke).toHaveBeenCalledWith('login-guard', {
      body: { action: 'clear', email: 'user@test.com' },
    });
    expect(rpc).not.toHaveBeenCalled();
  });

  it('nao chama a RPC de limpeza com a sessao do usuario quando a edge falha', async () => {
    const invoke = supabase.functions.invoke as ReturnType<typeof vi.fn>;
    invoke.mockResolvedValue({ data: null, error: new Error('unavailable') });
    const rpc = supabase.rpc as ReturnType<typeof vi.fn>;

    const { result } = renderHook(() => useLoginLockout());
    await act(async () => {
      await result.current.clearAttempts('user@test.com');
    });

    // A RPC foi revogada para `authenticated` (migration 20261218090000):
    // limpar pelo navegador com a sessao do usuario zeraria as falhas dele.
    expect(rpc).not.toHaveBeenCalledWith('clear_login_attempts', expect.anything());
    expect(result.current.lockoutStatus).toEqual({ isLocked: false, remainingSeconds: 0, attemptCount: 0 });
  });
});