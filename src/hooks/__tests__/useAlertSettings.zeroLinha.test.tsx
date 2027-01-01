import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

/**
 * E426 / E008 (OBS-G-05): UPDATE barrado pela policy responde sucesso com ZERO
 * linha. Sem conferir o retorno, `alert_configurations` mostrava
 * "Configuracoes salvas com sucesso!" sem gravar nada. Estes casos falham sem
 * `exigirLinhasGravadas` e passam com ele.
 */
const estado = vi.hoisted(() => ({ linhas: 1, grava: 0 }));

vi.mock('@/integrations/supabase/client', () => {
  const builder = () => {
    let gravando = false;
    const b = {
      update: () => { gravando = true; return b; },
      insert: () => { gravando = true; return b; },
      eq: () => b,
      select: () => {
        if (gravando) {
          estado.grava += 1;
          return Promise.resolve({ data: estado.linhas > 0 ? [{ id: 'r1' }] : [], error: null });
        }
        return b;
      },
      maybeSingle: async () => ({ data: { id: 'r1' }, error: null }),
      then: (ok: (v: unknown) => unknown, fail?: (e: unknown) => unknown) =>
        Promise.resolve({ data: null, error: null }).then(ok, fail),
    };
    return b;
  };
  return { supabase: { from: () => builder() } };
});

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/utils/logger', () => ({ logger: { error: vi.fn() } }));
vi.mock('@/lib/toastErroComRetry', () => ({ toastErroComRetry: vi.fn() }));

import { toast } from 'sonner';
import { useAlertSettings } from '../useAlertSettings';

const wrapper = ({ children }: { children: React.ReactNode }) =>
  React.createElement(QueryClientProvider, { client: new QueryClient() }, children);

describe('E426: alertas so avisam sucesso quando o banco gravou', () => {
  beforeEach(() => { estado.linhas = 1; estado.grava = 0; vi.clearAllMocks(); });

  it('com linha gravada avisa sucesso uma vez', async () => {
    const { result } = renderHook(() => useAlertSettings(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => { await result.current.saveSettings(); });
    expect(estado.grava).toBe(3);
    expect(toast.success).toHaveBeenCalledTimes(1);
    expect(result.current.hasChanges).toBe(false);
  });

  it('com zero linha (policy barrou) nao avisa sucesso', async () => {
    estado.linhas = 0;
    const { result } = renderHook(() => useAlertSettings(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => { await result.current.saveSettings(); });
    expect(estado.grava).toBeGreaterThan(0);
    expect(toast.success).not.toHaveBeenCalled();
  });
});
