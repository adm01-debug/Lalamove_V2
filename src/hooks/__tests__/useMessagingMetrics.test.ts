import { describe, it, expect } from 'vitest';
import { calcularMetricas, type BadgeParaMetrica, type MensagemParaMetrica } from '../useMessagingMetrics';

// Etapa 140: o painel precisa acertar as contas que o piloto usa para decidir
// se liga o canal real. Sem estes casos, "—" e "0%" se confundiriam e um
// fallback passaria despercebido.

function saida(over: Partial<MensagemParaMetrica> = {}): MensagemParaMetrica {
  return {
    direction: 'outbound',
    status: 'delivered',
    channel: 'whatsapp',
    event: 'ORDER_MATCHED',
    driver_id: 'd1',
    sent_at: '2026-12-01T10:00:00.000Z',
    delivered_at: '2026-12-01T10:00:30.000Z',
    created_at: '2026-12-01T10:00:00.000Z',
    fallback_of: null,
    ...over,
  };
}

function entrada(over: Partial<MensagemParaMetrica> = {}): MensagemParaMetrica {
  return saida({ direction: 'inbound', status: 'delivered', sent_at: null, delivered_at: null, ...over });
}

function badge(over: Partial<BadgeParaMetrica> = {}): BadgeParaMetrica {
  return { created_at: '2026-12-01T10:00:00.000Z', acknowledged_at: '2026-12-01T10:05:00.000Z', ...over };
}

describe('calcularMetricas (etapa 140)', () => {
  it('sem dados devolve null, nao zero', () => {
    const m = calcularMetricas({ mensagens: [], badges: [] });
    expect(m.percentualEntregue).toBeNull();
    expect(m.tempoAteEntregaMin).toBeNull();
    expect(m.percentualConfirmou).toBeNull();
    expect(m.tempoRespostaOperadorMin).toBeNull();
  });

  it('% entregue ignora fila e bloqueio e conta tempo ate entregar', () => {
    const m = calcularMetricas({
      mensagens: [
        saida({ driver_id: 'd1' }), // 30 s
        saida({ driver_id: 'd2', status: 'failed', delivered_at: null }), // falhou
        saida({ driver_id: 'd3', status: 'queued', sent_at: null, delivered_at: null }), // nao conta
        saida({ driver_id: 'd4', status: 'suppressed', sent_at: null, delivered_at: null }), // nao conta
      ],
      badges: [],
    });

    expect(m.mensagensDeSaida).toBe(4);
    expect(m.tentativas).toBe(2);
    expect(m.entregues).toBe(1);
    expect(m.percentualEntregue).toBe(50);
    expect(m.tempoAteEntregaMin).toBeCloseTo(0.5, 5);
  });

  it('ignora entrega acima de 72 h na media', () => {
    const m = calcularMetricas({
      mensagens: [
        saida({ driver_id: 'd1' }),
        saida({ driver_id: 'd2', delivered_at: '2026-12-09T10:00:00.000Z' }), // 8 dias: outlier
      ],
      badges: [],
    });
    expect(m.tempoAteEntregaMin).toBeCloseTo(0.5, 5);
  });

  it('conta fallback SMS separado da saida total', () => {
    const m = calcularMetricas({
      mensagens: [
        saida({ driver_id: 'd1' }),
        saida({ driver_id: 'd1', channel: 'sms', fallback_of: 'm-1' }),
        saida({ driver_id: 'd2', channel: 'sms' }), // SMS direto, nao fallback
      ],
      badges: [],
    });
    expect(m.fallbackSms).toBe(1);
    expect(m.percentualFallback).toBeCloseTo(33.3, 1);
  });

  it('motorista conta uma vez por confirmacao, nao por mensagem', () => {
    const m = calcularMetricas({
      mensagens: [
        saida({ driver_id: 'd1' }),
        saida({ driver_id: 'd2' }),
        saida({ driver_id: 'd3' }),
        entrada({ driver_id: 'd1', event: 'DRIVER_CONFIRMED' }),
        entrada({ driver_id: 'd1', event: 'DRIVER_CONFIRMED' }),
        entrada({ driver_id: 'd2', event: 'QUESTION' }),
      ],
      badges: [],
    });
    expect(m.motoristasAvisados).toBe(3);
    expect(m.motoristasConfirmaram).toBe(1);
    expect(m.percentualConfirmou).toBeCloseTo(33.3, 1);
  });

  it('tempo do operador usa so avisos ja reconhecidos', () => {
    const m = calcularMetricas({
      mensagens: [],
      badges: [
        badge(),
        badge({ created_at: '2026-12-01T10:00:00.000Z', acknowledged_at: '2026-12-01T10:15:00.000Z' }),
        badge({ acknowledged_at: null }),
      ],
    });
    expect(m.badges).toBe(3);
    expect(m.badgesReconhecidos).toBe(2);
    expect(m.tempoRespostaOperadorMin).toBe(10);
  });
});
