import { describe, it, expect } from 'vitest';
import { summarizeChannelHealth, type ChannelHealthRow } from './useMessaging';

function row(
  status: string,
  channel = 'whatsapp',
  createdAt = '2026-12-12T10:00:00Z',
  error_code: string | null = null,
): ChannelHealthRow {
  return { channel, status, error_code, created_at: createdAt };
}

describe('summarizeChannelHealth', () => {
  it('sem mensagens no periodo devolve sem_dados', () => {
    const health = summarizeChannelHealth([], 'whatsapp');
    expect(health.status).toBe('sem_dados');
    expect(health.delivered).toBe(0);
  });

  it('so entregas libera o canal', () => {
    const health = summarizeChannelHealth([row('sent'), row('delivered')], 'whatsapp');
    expect(health.status).toBe('ok');
    expect(health.delivered).toBe(2);
  });

  it('falha com entrega no periodo vira atencao e mostra o ultimo erro', () => {
    const health = summarizeChannelHealth(
      [
        row('delivered'),
        row('failed', 'whatsapp', '2026-12-12T09:00:00Z', 'timeout'),
        row('failed', 'whatsapp', '2026-12-12T11:00:00Z', 'invalid_number'),
      ],
      'whatsapp',
    );
    expect(health.status).toBe('atencao');
    expect(health.failed).toBe(2);
    expect(health.lastErrorCode).toBe('invalid_number');
    expect(health.lastFailureAt).toBe('2026-12-12T11:00:00Z');
  });

  it('falha sem nenhuma entrega marca canal instavel', () => {
    const health = summarizeChannelHealth([row('failed', 'whatsapp', '2026-12-12T11:00:00Z', 'auth')], 'whatsapp');
    expect(health.status).toBe('instavel');
  });

  it('ignora o outro canal e conta suppressed/enfileirados', () => {
    const health = summarizeChannelHealth(
      [row('suppressed'), row('queued'), row('delivered', 'sms')],
      'whatsapp',
    );
    expect(health.suppressed).toBe(1);
    expect(health.queued).toBe(1);
    expect(health.delivered).toBe(0);
    expect(health.status).toBe('ok');
  });
});

/**
 * Item 394: o aviso de instancia do Zapp manda no painel. Sem isso um canal
 * caido sem trafego aparecia como "sem_dados" e nao alertava ninguem.
 */
describe('summarizeChannelHealth com channel.status (item 394)', () => {
  it('canal caido fica instavel mesmo sem nenhuma mensagem', () => {
    const health = summarizeChannelHealth([], 'whatsapp', {
      metadata: { state: 'down', instance: 'logistica' },
      created_at: '2026-12-17T12:00:00Z',
    });
    expect(health.status).toBe('instavel');
    expect(health.reportedState).toBe('down');
  });

  it('reconectando fica atencao e nao instavel', () => {
    const health = summarizeChannelHealth([row('sent')], 'whatsapp', {
      metadata: { state: 'connecting' },
      created_at: '2026-12-17T12:00:00Z',
    });
    expect(health.status).toBe('atencao');
  });

  it('conectado nao sobrepoe falhas do ledger', () => {
    const health = summarizeChannelHealth(
      [row('failed', 'whatsapp', '2026-12-12T11:00:00Z')],
      'whatsapp',
      { metadata: { state: 'connected' }, created_at: '2026-12-17T12:00:00Z' },
    );
    expect(health.status).toBe('atencao');
    expect(health.reportedState).toBe('connected');
  });

  it('sem aviso o resumo do ledger continua igual', () => {
    const health = summarizeChannelHealth([], 'whatsapp', null);
    expect(health.status).toBe('sem_dados');
    expect(health.reportedState).toBeNull();
  });

  it('sms nunca herda o estado de whatsapp', () => {
    const health = summarizeChannelHealth([], 'sms', {
      metadata: { state: 'down' },
      created_at: '2026-12-17T12:00:00Z',
    });
    expect(health.status).toBe('sem_dados');
    expect(health.reportedState).toBeNull();
  });
});
/**
 * Item 394: o aviso de instancia do Zapp manda no painel. Sem isso um canal
 * caido sem trafego aparecia como "sem_dados" e nao alertava ninguem.
 */
describe('summarizeChannelHealth com channel.status (item 394)', () => {
  it('canal caido fica instavel mesmo sem nenhuma mensagem', () => {
    const health = summarizeChannelHealth([], 'whatsapp', {
      metadata: { state: 'down', instance: 'logistica' },
      created_at: '2026-12-17T12:00:00Z',
    });
    expect(health.status).toBe('instavel');
    expect(health.reportedState).toBe('down');
  });

  it('reconectando fica atencao e nao instavel', () => {
    const health = summarizeChannelHealth([row('sent')], 'whatsapp', {
      metadata: { state: 'connecting' },
      created_at: '2026-12-17T12:00:00Z',
    });
    expect(health.status).toBe('atencao');
  });

  it('conectado nao sobrepoe falhas do ledger', () => {
    const health = summarizeChannelHealth(
      [row('failed', 'whatsapp', '2026-12-12T11:00:00Z')],
      'whatsapp',
      { metadata: { state: 'connected' }, created_at: '2026-12-17T12:00:00Z' },
    );
    expect(health.status).toBe('atencao');
    expect(health.reportedState).toBe('connected');
  });

  it('sem aviso o resumo do ledger continua igual', () => {
    const health = summarizeChannelHealth([], 'whatsapp', null);
    expect(health.status).toBe('sem_dados');
    expect(health.reportedState).toBeNull();
  });

  it('sms nunca herda o estado de whatsapp', () => {
    const health = summarizeChannelHealth([], 'sms', {
      metadata: { state: 'down' },
      created_at: '2026-12-17T12:00:00Z',
    });
    expect(health.status).toBe('sem_dados');
    expect(health.reportedState).toBeNull();
  });
});