/**
 * Circuit Breaker Pattern Utility
 * Previne falhas em cascata ao lidar com integrações instáveis.
 *
 * Regra de domínio (`docs/agentes/regras-dominio.md`): chamada externa passa
 * por aqui — erro que "desaparece" pode ser circuito aberto, não sucesso.
 */

import { logger } from '@/utils/logger';

export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF-OPEN';

export interface CircuitBreakerOptions {
  /** Número de falhas consecutivas antes de abrir o circuito. */
  failureThreshold: number;
  /** Tempo em ms para esperar antes de tentar novamente (half-open). */
  cooldownPeriod: number;
  name: string;
  /**
   * Decide se o erro conta como falha da integração. Erro de negócio
   * (payload inválido, 4xx) não deve derrubar a integração para todos.
   * Padrão: todo erro conta.
   */
  isFailure?: (error: unknown) => boolean;
}

interface CircuitEntry {
  failures: number;
  lastFailure: number;
  state: CircuitState;
}

const registry: Record<string, CircuitEntry> = {};

/** Erro de falha rápida: lançado enquanto o circuito está aberto, sem chamar a integração. */
export class CircuitBreakerOpenError extends Error {
  readonly circuit: string;
  readonly cooldownPeriod: number;

  constructor(circuit: string, cooldownPeriod: number, remainingMs: number) {
    super(
      `Integração ${circuit} temporariamente indisponível: circuito aberto após falhas repetidas. ` +
        `Nova tentativa em ~${Math.max(1, Math.ceil(remainingMs / 1000))}s.`,
    );
    this.name = 'CircuitBreakerOpenError';
    this.circuit = circuit;
    this.cooldownPeriod = cooldownPeriod;
  }
}

/** Estado atual do circuito — `CLOSED` quando nunca houve falha. */
export function getCircuitState(name: string): CircuitState {
  return registry[name] ? registry[name].state : 'CLOSED';
}

/** Zera o registro — usado em teste e em "tentar de novo" manual. */
export function resetCircuit(name?: string): void {
  if (name) {
    delete registry[name];
  } else {
    Object.keys(registry).forEach((key) => delete registry[key]);
  }
}

export async function withCircuitBreaker<T>(
  fn: () => Promise<T>,
  options: CircuitBreakerOptions,
): Promise<T> {
  const { name, failureThreshold, cooldownPeriod, isFailure } = options;

  if (!registry[name]) {
    registry[name] = { failures: 0, lastFailure: 0, state: 'CLOSED' };
  }
  const circuit = registry[name];

  // Circuito aberto: falha rápido até o cooldown passar (então vira half-open).
  if (circuit.state === 'OPEN') {
    const elapsed = Date.now() - circuit.lastFailure;
    if (elapsed > cooldownPeriod) {
      circuit.state = 'HALF-OPEN';
    } else {
      throw new CircuitBreakerOpenError(name, cooldownPeriod, cooldownPeriod - elapsed);
    }
  }

  try {
    const result = await fn();
    circuit.failures = 0;
    circuit.state = 'CLOSED';
    return result;
  } catch (error) {
    if (isFailure && !isFailure(error)) {
      throw error;
    }
    circuit.failures += 1;
    circuit.lastFailure = Date.now();
    if (circuit.failures >= failureThreshold) {
      circuit.state = 'OPEN';
      logger.error(`Circuito ${name} aberto após ${circuit.failures} falhas seguidas`, error, {
        circuit: name,
        cooldownPeriod,
      });
    }
    throw error;
  }
}