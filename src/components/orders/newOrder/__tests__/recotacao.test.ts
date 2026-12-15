// Item 99: quando a edge recotou a cotacao e o preco mudou, nada foi cobrado.
// A tela precisa mostrar o valor novo e voltar ao passo de confirmacao — se
// tratasse como erro generico, o operador recotizaria a mao e perderia o stop.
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

import { useOrderSubmission } from '../useOrderSubmission';
import { initialNewOrderForm } from '../constantes';

const validacaoOk = { valid: true as const, e164: '+5541999999999', national: '(41) 99999-9999', country: 'BR' as const };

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

async function cotarEPedir(quotationId: string, expiresAt: string, respostaPedido: unknown) {
  invoke.mockResolvedValueOnce({
    data: {
      data: {
        quotationId,
        stops: [{ stopId: 's1' }, { stopId: 's2' }],
        priceBreakdown: { total: '50.00', currency: 'BRL' },
        expiresAt,
      },
    },
    error: null,
  });
  const { result } = montar();
  await act(async () => { await result.current.handleGetQuotation(); });
  invoke.mockResolvedValueOnce({ data: respostaPedido, error: null });
  await act(async () => { await result.current.handleCreateOrder(); });
  return result;
}

describe('useOrderSubmission — cotacao recotada pela edge (item 99)', () => {
  beforeEach(() => invoke.mockReset());

  it('preco novo mostra o valor da edge e pede confirmacao de novo', async () => {
    const expiresAt = new Date(Date.now() + 3 * 60_000).toISOString();
    const result = await cotarEPedir('q1', expiresAt, {
      error: 'O preco da cotacao mudou. Revise o novo valor e confirme de novo.',
      code: 'QUOTATION_PRICE_CHANGED',
      quotationId: 'q2',
      stopIds: ['s1', 's2'],
      previousTotal: '50.00',
      totalFee: '57.50',
      totalFeeCurrency: 'BRL',
      expiresAt,
    });
    expect(result.current.step).toBe('quoted');
    expect(result.current.quotation?.quotationId).toBe('q2');
    expect(result.current.priceChange).toEqual({ from: '50.00', to: '57.50' });
  });

  it('cotacao sem data de validade nao bloqueia o envio localmente', async () => {
    await cotarEPedir('q1', '', { orderId: 'LM-1' });
    // Duas chamadas ao invoke: cotacao + pedido (nao uma recotacao extra no front).
    expect(invoke).toHaveBeenCalledTimes(2);
    expect(invoke.mock.calls[0][1].body.action).toBe('quotation');
    expect(invoke.mock.calls[1][1].body.action).toBe('order');
  });
<<<<<<< HEAD
=======

  it('409 QUOTATION_PRICE_CHANGED chega a tela (o error nao pode ser lancado antes)', async () => {
    const { FunctionsHttpError } = await import('@supabase/supabase-js');
    const body = {
      error: 'O preco da cotacao mudou. Revise o novo valor e confirme de novo.',
      code: 'QUOTATION_PRICE_CHANGED',
      quotationId: 'q2',
      stopIds: ['s1', 's2'],
      previousTotal: '50.00',
      totalFee: '57.50',
      totalFeeCurrency: 'BRL',
      expiresAt: new Date(Date.now() + 3 * 60_000).toISOString(),
    };
    const err = new FunctionsHttpError(
      new Response(JSON.stringify(body), { status: 409, headers: { 'Content-Type': 'application/json' } }),
    );
    invoke.mockResolvedValueOnce({
      data: {
        data: {
          quotationId: 'q1',
          stops: [{ stopId: 's1' }, { stopId: 's2' }],
          priceBreakdown: { total: '50.00', currency: 'BRL' },
          expiresAt: new Date(Date.now() + 3 * 60_000).toISOString(),
        },
      },
      error: null,
    });
    const { result } = montar();
    await act(async () => { await result.current.handleGetQuotation(); });
    invoke.mockResolvedValueOnce({ data: null, error: err });
    await act(async () => { await result.current.handleCreateOrder(); });
    expect(result.current.step).toBe('quoted');
    expect(result.current.quotation?.quotationId).toBe('q2');
    expect(result.current.priceChange).toEqual({ from: '50.00', to: '57.50' });
  });

  it('409 QUOTATION_EXPIRED pede nova cotacao em vez de erro generico', async () => {
    const { FunctionsHttpError } = await import('@supabase/supabase-js');
    const err = new FunctionsHttpError(
      new Response(
        JSON.stringify({ error: 'A cotacao venceu.', code: 'QUOTATION_EXPIRED' }),
        { status: 409, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    invoke.mockResolvedValueOnce({
      data: {
        data: {
          quotationId: 'q1',
          stops: [{ stopId: 's1' }, { stopId: 's2' }],
          priceBreakdown: { total: '50.00', currency: 'BRL' },
          expiresAt: new Date(Date.now() + 3 * 60_000).toISOString(),
        },
      },
      error: null,
    });
    const { result } = montar();
    await act(async () => { await result.current.handleGetQuotation(); });
    invoke.mockResolvedValueOnce({ data: null, error: err });
    await act(async () => { await result.current.handleCreateOrder(); });
    expect(result.current.step).toBe('quoted');
    expect(result.current.error).toBeNull();
  });
>>>>>>> 79e23187 (fix(pedidos): pedido recotado usa os stopId da cotacao nova e o limite de idade fica no servidor)
});
