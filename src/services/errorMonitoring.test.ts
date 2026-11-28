import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Etapa 054 (M-016): o grant anon de `runtime_error_logs` foi revogado e a
// policy e FOR INSERT TO authenticated. Sem o token da sessao a requisicao sai
// anonima, volta 403 e o erro do usuario se perde — a tela de monitoramento
// fica vazia e parece que nao ha erro nenhum.
const getSession = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { auth: { getSession: () => getSession() } },
}));

vi.mock('@/utils/logger', () => ({
  logger: { warn: () => {}, error: () => {}, log: () => {} },
}));

function jsonOk(body: unknown) {
  return Promise.resolve({ ok: true, json: () => Promise.resolve(body) });
}

describe('errorMonitoring — autenticacao da escrita', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://proj.supabase.co');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_x');
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
    getSession.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  async function disparar(mensagem: string) {
    const { captureError } = await import('./errorMonitoring');
    captureError(new Error(mensagem), { source: 'manual' });
    // captureError nao e awaited: deixa a cadeia de promessas correr
    for (let i = 0; i < 20 && fetchMock.mock.calls.length === 0; i++) {
      await Promise.resolve();
    }
    await new Promise((r) => setTimeout(r, 0));
  }

  it('usa o access_token da sessao, nao a chave publicavel', async () => {
    getSession.mockResolvedValue({
      data: { session: { access_token: 'jwt-do-usuario', user: { id: 'u1' } } },
    });
    fetchMock.mockImplementation(() => jsonOk([]));

    await disparar('falha A');

    expect(fetchMock).toHaveBeenCalledTimes(2); // SELECT por fingerprint + INSERT
    for (const chamada of fetchMock.mock.calls) {
      const headers = (chamada[1] as RequestInit).headers as Record<string, string>;
      expect(headers['Authorization']).toBe('Bearer jwt-do-usuario');
      expect(headers['apikey']).toBe('sb_publishable_x');
    }
    const insert = fetchMock.mock.calls[1];
    expect(insert[0]).toBe('https://proj.supabase.co/rest/v1/runtime_error_logs');
    expect((insert[1] as RequestInit).method).toBe('POST');
  });

  it('sem sessao nao tenta gravar (a policy exige authenticated)', async () => {
    getSession.mockResolvedValue({ data: { session: null } });

    await disparar('falha B');

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sessao sem access_token tambem nao grava', async () => {
    getSession.mockResolvedValue({ data: { session: { user: { id: 'u1' } } } });

    await disparar('falha C');

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
