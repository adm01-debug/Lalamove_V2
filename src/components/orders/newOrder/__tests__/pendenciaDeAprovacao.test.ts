// E407 (DD-13): corrida acima do teto ou fora da Grande SP nao sai para a Lalamove.
// A edge responde 202 CORRIDA_AGUARDANDO_APROVACAO e a tela tem que mostrar o aviso,
// sem tratar como erro generico e sem chamar a Lalamove de novo.
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';

const invoke = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: (...args: unknown[]) => invoke(...args) } },
}));
vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), {
    success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn(),
  }),
}));
vi.mock('@/hooks/useContacts', () => ({
  useContacts: () => ({ upsertContact: vi.fn(), contacts: [], isLoading: false }),
}));

import { toast } from 'sonner';
import { useOrderSubmission } from '../useOrderSubmission';
import { initialNewOrderForm } from '../constantes';

// Item 553: celular valido agora carrega `isMobile`.
const validacaoOk = { valid: true as const, e164: '+5541999999999', national: '(41) 99999-9999', country: 'BR' as const, isMobile: true };

function montar() {
  return renderHook(() => useOrderSubmission({
    form: initialNewOrderForm,
    pickupGeo: null,
    deliveryGeo: null,
    senderPhoneValidation: validacaoOk,
    recipientPhoneValidation: validacaoOk,
    scheduleValidation: { valid: true, iso: '', error: '' },
    approachRadiusValidation: { valid: true, value: null },
    approachEtaValidation: { valid: true, value: null },
    acceptsItem: false,
    isValid: true,
    setServerFieldError: vi.fn(),
    resetForm: vi.fn(),
    onOpenChange: vi.fn(),
    onSuccess: vi.fn(),
  }));
}

const cotacao = {
  quotationId: 'q1',
  stops: [{ stopId: 's1' }, { stopId: 's2' }],
  priceBreakdown: { total: '180.00', currency: 'BRL' },
  expiresAt: new Date(Date.now() + 3 * 60_000).toISOString(),
};

async function cotar(result: { current: ReturnType<typeof useOrderSubmission> }) {
  invoke.mockResolvedValueOnce({ data: { data: cotacao }, error: null });
  await act(async () => { await result.current.handleGetQuotation(); });
}

const aguardando = {
  code: 'CORRIDA_AGUARDANDO_APROVACAO',
  error: 'Corrida de R$ 180,00 acima do teto de R$ 150,00: aguardando aprovacao da Coordenacao de Logistica.',
  aprovacaoId: 'a1',
  status: 'pendente',
  motivo: 'valor',
  valor: 180,
  teto: 150,
};

describe('E407 â€” corrida aguardando aprovacao', () => {
  beforeEach(() => { invoke.mockReset(); (toast.warning as ReturnType<typeof vi.fn>).mockReset(); });

  it('200 com code CORRIDA_AGUARDANDO_APROVACAO mostra o aviso e mantem a cotacao na tela', async () => {
    const { result } = montar();
    await cotar(result);
    // A edge devolve `result` embrulhado pelo cliente: invoke -> data (corpo da funcao).
    invoke.mockResolvedValueOnce({ data: aguardando, error: null });
    await act(async () => { await result.current.handleCreateOrder(); });
    expect(result.current.step).toBe('quoted');
    expect(result.current.quotation?.quotationId).toBe('q1');
    expect(result.current.aguardoAprovacao).toContain('aguardando');
    expect(toast.warning).toHaveBeenCalled();
    // cotacao + pedido: nenhuma chamada extra a Lalamove depois da resposta de pendencia.
    expect(invoke).toHaveBeenCalledTimes(2);
    expect(invoke.mock.calls[1][1].body.action).toBe('order');
  });

  it('202 como FunctionsHttpError tambem mostra o aviso', async () => {
    const { FunctionsHttpError } = await import('@supabase/supabase-js');
    const { result } = montar();
    await cotar(result);
    const err = new FunctionsHttpError(
      new Response(JSON.stringify(aguardando), { status: 202, headers: { 'Content-Type': 'application/json' } }),
    );
    invoke.mockResolvedValueOnce({ data: null, error: err });
    await act(async () => { await result.current.handleCreateOrder(); });
    expect(result.current.step).toBe('quoted');
    expect(result.current.aguardoAprovacao).toContain('aguardando');
    expect(invoke).toHaveBeenCalledTimes(2);
  });

  it('erro de servidor comum continua mostrando erro, sem aviso de aprovacao', async () => {
    const { result } = montar();
    await cotar(result);
    invoke.mockResolvedValueOnce({ data: { error: 'Falha ao criar pedido', code: 'INTERNAL_ERROR' }, error: null });
    await act(async () => { await result.current.handleCreateOrder(); });
    expect(result.current.aguardoAprovacao).toBeNull();
    expect(result.current.error).toContain('Falha ao criar pedido');
  });
});
