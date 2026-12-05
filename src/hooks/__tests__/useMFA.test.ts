import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

// Etapa 096: a trilha de auditoria de MFA estava vazia em producao (0 linhas em
// `mfa_sessions`) porque `log_mfa_session()` era um trigger orfao, nunca chamado.
// Estes testes provam que o front registra a verificacao nos DOIS caminhos
// (enrollment e login) e que uma falha do registro NAO derruba o login.
//
// O front NAO chama a RPC direto: quem grava e a edge `mfa-session-log`, porque
// so o servidor ve `ip_address` e `user_agent` (o navegador nao os repassa de
// forma confiavel). Por isso o duble aqui e `functions.invoke`.

const invoke = vi.fn();
const verify = vi.fn();
const challenge = vi.fn();
const enroll = vi.fn();
const listFactors = vi.fn();
const getAuthenticatorAssuranceLevel = vi.fn();
const toastError = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    functions: { invoke: (...a: unknown[]) => invoke(...a) },
    auth: {
      mfa: {
        verify: (...a: unknown[]) => verify(...a),
        challenge: (...a: unknown[]) => challenge(...a),
        enroll: (...a: unknown[]) => enroll(...a),
        listFactors: (...a: unknown[]) => listFactors(...a),
        getAuthenticatorAssuranceLevel: (...a: unknown[]) => getAuthenticatorAssuranceLevel(...a),
      },
    },
  },
}));

vi.mock('sonner', () => ({
  toast: { error: (...a: unknown[]) => toastError(...a), success: () => {} },
}));

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('../useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));

import { useMFA } from '../useMFA';

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return React.createElement(QueryClientProvider, { client: qc }, children);
}

const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  vi.clearAllMocks();
  invoke.mockResolvedValue({ data: null, error: null });
  verify.mockResolvedValue({ data: { access_token: 't' }, error: null });
  challenge.mockResolvedValue({ data: { id: 'ch-1' }, error: null });
  enroll.mockResolvedValue({ data: { id: 'f1', totp: { qr_code: 'q', secret: 's' } }, error: null });
  listFactors.mockResolvedValue({ data: { totp: [{ id: 'f1', status: 'verified' }] }, error: null });
  getAuthenticatorAssuranceLevel.mockResolvedValue({
    data: { currentLevel: 'aal2', nextLevel: 'aal2' },
  });
});

describe('useMFA - auditoria (etapa 096)', () => {
  it('registra a sessao MFA no enrollment apos o verify', async () => {
    const { result } = renderHook(() => useMFA(), { wrapper });

    act(() => result.current.startEnrollment({ friendlyName: 'Celular' } as never));
    await waitFor(() => expect(result.current.qrCode).toBe('q'));

    act(() => result.current.verifyEnrollment('123456'));
    await waitFor(() => expect(verify).toHaveBeenCalled());

    expect(verify).toHaveBeenCalledWith({ factorId: 'f1', challengeId: 'ch-1', code: '123456' });
    await waitFor(() => expect(invoke).toHaveBeenCalledWith('mfa-session-log', { body: { aal_level: 'aal2' } }));
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(result.current.qrCode).toBeNull();
  });

  it('registra a sessao MFA no login apos o verify', async () => {
    const { result } = renderHook(() => useMFA(), { wrapper });
    await waitFor(() => expect(result.current.factors.length).toBe(1));

    act(() => result.current.createChallenge());
    await waitFor(() => expect(challenge).toHaveBeenCalled());

    act(() => result.current.verifyChallenge('654321'));
    await waitFor(() => expect(verify).toHaveBeenCalled());

    expect(verify).toHaveBeenCalledWith({ factorId: 'f1', challengeId: 'ch-1', code: '654321' });
    await waitFor(() => expect(invoke).toHaveBeenCalledWith('mfa-session-log', { body: { aal_level: 'aal2' } }));
    expect(invoke).toHaveBeenCalledTimes(1);
  });

  it('nao registra nada quando o verify falha', async () => {
    verify.mockResolvedValue({ data: null, error: new Error('codigo invalido') });

    const { result } = renderHook(() => useMFA(), { wrapper });
    await waitFor(() => expect(result.current.factors.length).toBe(1));

    act(() => result.current.createChallenge());
    await waitFor(() => expect(challenge).toHaveBeenCalled());

    act(() => result.current.verifyChallenge('000000'));
    await waitFor(() => expect(toastError).toHaveBeenCalled());

    expect(invoke).not.toHaveBeenCalled();
  });

  it('login continua funcionando quando o registro da auditoria falha', async () => {
    invoke.mockRejectedValue(new Error('rede fora'));

    const { result } = renderHook(() => useMFA(), { wrapper });
    await waitFor(() => expect(result.current.factors.length).toBe(1));

    act(() => result.current.createChallenge());
    await waitFor(() => expect(challenge).toHaveBeenCalled());

    act(() => result.current.verifyChallenge('654321'));
    await waitFor(() => expect(invoke).toHaveBeenCalledWith('mfa-session-log', { body: { aal_level: 'aal2' } }));
    await flush();

    // verify concluiu; o erro do registro nao vira erro de verificacao
    expect(toastError).not.toHaveBeenCalledWith(expect.stringContaining('Código inválido'));
  });

  it('enrollment continua funcionando quando o registro da auditoria falha', async () => {
    invoke.mockRejectedValue(new Error('rede fora'));

    const { result } = renderHook(() => useMFA(), { wrapper });

    act(() => result.current.startEnrollment({ friendlyName: 'Celular' } as never));
    await waitFor(() => expect(result.current.qrCode).toBe('q'));

    act(() => result.current.verifyEnrollment('123456'));
    await waitFor(() => expect(invoke).toHaveBeenCalledWith('mfa-session-log', { body: { aal_level: 'aal2' } }));
    await flush();

    expect(toastError).not.toHaveBeenCalledWith(expect.stringContaining('Código inválido'));
    expect(result.current.qrCode).toBeNull();
  });
});