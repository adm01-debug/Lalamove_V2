import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  withCircuitBreaker,
  getCircuitState,
  resetCircuit,
  CircuitBreakerOpenError,
} from '../circuitBreaker';

const opts = { name: 'teste-integracao', failureThreshold: 3, cooldownPeriod: 30_000 };

describe('withCircuitBreaker', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-13T12:00:00Z'));
    resetCircuit();
  });

  afterEach(() => {
    vi.useRealTimers();
    resetCircuit();
  });

  it('devolve o resultado e mantém o circuito fechado quando a chamada funciona', async () => {
    await expect(withCircuitBreaker(async () => 'ok', opts)).resolves.toBe('ok');
    expect(getCircuitState(opts.name)).toBe('CLOSED');
  });

  it('abre após o limite de falhas e falha rápido sem chamar a integração', async () => {
    const fn = vi.fn(async () => {
      throw new Error('timeout');
    });

    for (let i = 0; i < opts.failureThreshold; i += 1) {
      await expect(withCircuitBreaker(fn, opts)).rejects.toThrow('timeout');
    }

    expect(getCircuitState(opts.name)).toBe('OPEN');
    expect(fn).toHaveBeenCalledTimes(opts.failureThreshold);

    await expect(withCircuitBreaker(fn, opts)).rejects.toBeInstanceOf(CircuitBreakerOpenError);
    // circuito aberto não chama a integração
    expect(fn).toHaveBeenCalledTimes(opts.failureThreshold);
  });

  it('meia-abertura depois do cooldown e fecha de novo com sucesso', async () => {
    const failing = vi.fn(async () => {
      throw new Error('timeout');
    });
    for (let i = 0; i < opts.failureThreshold; i += 1) {
      await expect(withCircuitBreaker(failing, opts)).rejects.toThrow();
    }
    expect(getCircuitState(opts.name)).toBe('OPEN');

    vi.setSystemTime(new Date('2026-12-13T12:00:31Z'));
    await expect(withCircuitBreaker(async () => 'voltou', opts)).resolves.toBe('voltou');
    expect(getCircuitState(opts.name)).toBe('CLOSED');
  });

  it('erro que não conta como falha não abre o circuito', async () => {
    const businessError = Object.assign(new Error('payload inválido'), { status: 400 });
    const fn = vi.fn(async () => {
      throw businessError;
    });

    for (let i = 0; i < opts.failureThreshold + 2; i += 1) {
      await expect(
        withCircuitBreaker(fn, { ...opts, isFailure: (error) => (error as { status?: number }).status !== 400 }),
      ).rejects.toThrow('payload inválido');
    }

    expect(getCircuitState(opts.name)).toBe('CLOSED');
  });
});