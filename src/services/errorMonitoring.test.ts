import { describe, it, expect, vi, beforeEach } from 'vitest';

// Etapa 054 (M-016): o grant anon de `runtime_error_logs` foi revogado e a
// policy e FOR INSERT TO authenticated. Sem o token da sessao a escrita sai
// anonima, volta 403 e o erro do usuario se perde — a tela de monitoramento
// fica vazia e parece que nao ha erro nenhum.
//
// A escrita vive na RPC `upsert_runtime_error` (contador atomico, autor sempre
// `auth.uid()`); o que este teste trava e a guarda do cliente: sem
// `session.access_token` o RPC nem e chamado.
const getSession = vi.fn();
const rpc = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: { getSession: () => getSession() },
    rpc: (...args: unknown[]) => rpc(...args),
  },
}));

vi.mock('@/utils/logger', () => ({
  logger: { warn: () => {}, error: () => {}, log: () => {} },
}));

describe('errorMonitoring — autenticacao da escrita', () => {
  beforeEach(() => {
    rpc.mockReset();
    rpc.mockResolvedValue({ error: null });
    getSession.mockReset();
  });

  async function disparar(mensagem: string) {
    const { captureError } = await import('./errorMonitoring');
    captureError(new Error(mensagem), { source: 'manual' });
    // captureError nao e awaited: deixa a cadeia de promessas correr
    for (let i = 0; i < 20 && rpc.mock.calls.length === 0; i++) {
      await Promise.resolve();
    }
    await new Promise((r) => setTimeout(r, 0));
  }

  it('com sessao grava pelo RPC upsert_runtime_error', async () => {
    getSession.mockResolvedValue({
      data: { session: { access_token: 'jwt-do-usuario', user: { id: 'u1' } } },
    });

    await disparar('falha A');

    expect(rpc).toHaveBeenCalledTimes(1);
    const [nome, params] = rpc.mock.calls[0] as [string, Record<string, unknown>];
    expect(nome).toBe('upsert_runtime_error');
    expect(params.p_error_message).toBe('falha A');
    expect(params.p_source).toBe('manual');
    expect(typeof params.p_fingerprint).toBe('string');
    expect((params.p_fingerprint as string).length).toBeGreaterThan(0);
  });

  it('sem sessao nao tenta gravar (a policy exige authenticated)', async () => {
    getSession.mockResolvedValue({ data: { session: null } });

    await disparar('falha B');

    expect(rpc).not.toHaveBeenCalled();
  });

  it('sessao sem access_token tambem nao grava', async () => {
    getSession.mockResolvedValue({ data: { session: { user: { id: 'u1' } } } });

    await disparar('falha C');

    expect(rpc).not.toHaveBeenCalled();
  });
});
