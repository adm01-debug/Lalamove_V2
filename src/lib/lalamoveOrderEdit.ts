/**
 * Bloco B (Etapas 7–12) — matriz canônica de operações pós-criação de pedido.
 *
 * A API v3 BR recusa operações fora de janela com erros específicos
 * (`ERR_ORDER_EDIT`, `ERR_CANCELLATION`, `ERR_INVALID_TIPS`). Em vez de
 * descobrir isso via 4xx, o front avalia a janela localmente e só habilita a
 * ação quando ela é legítima — o erro remoto vira apenas rede de segurança.
 *
 * Fonte: docs/LALAMOVE_MASTER_ANALYSIS.md (Bloco B) + errata de produção.
 */

import { TELEFONE_RESTRITO } from '@/lib/telefoneRestrito';
import type { LalamoveOrderStatus } from '@/types/lalamove';
import { formatCurrency } from '@/lib/format';

/** Operações pós-criação suportadas pelo hub. */
export type OrderOperation = 'edit' | 'cancel' | 'priorityFee' | 'changeDriver';

export interface OperationVerdict {
  /** `true` quando a operação pode ser tentada contra a Lalamove. */
  allowed: boolean;
  /** Motivo em PT-BR — exibido como tooltip/hint quando bloqueado. */
  reason: string;
  /** Erro que a Lalamove devolveria caso a operação fosse forçada. */
  expectedError?:
    | 'ERR_ORDER_EDIT'
    | 'ERR_CANCELLATION'
    | 'ERR_INVALID_TIPS'
    | 'ERR_INVALID_ORDER_STATUS'
    | 'ERR_CHANGE_DRIVER';
}

/** Aliases internos/legados do hub mapeados para o enum canônico da v3. */
const STATUS_ALIASES: Readonly<Record<string, LalamoveOrderStatus>> = {
  PENDING: 'ASSIGNING_DRIVER',
  MATCHING: 'ASSIGNING_DRIVER',
  ASSIGNING_DRIVER: 'ASSIGNING_DRIVER',
  MATCHED: 'ON_GOING',
  ONGOING: 'ON_GOING',
  ON_GOING: 'ON_GOING',
  PICKED_UP: 'PICKED_UP',
  DELIVERING: 'DELIVERING',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELED',
  CANCELED: 'CANCELED',
  REJECTED: 'REJECTED',
  EXPIRED: 'EXPIRED',
};

/** Normaliza qualquer rótulo de status conhecido para o enum canônico. */
export function normalizeOrderStatus(raw: string | null | undefined): LalamoveOrderStatus | null {
  if (!raw) return null;
  return STATUS_ALIASES[raw.trim().toUpperCase()] ?? null;
}

const TERMINAL: readonly LalamoveOrderStatus[] = ['COMPLETED', 'CANCELED', 'REJECTED', 'EXPIRED'];

/** `true` quando o pedido já chegou a um estado final e nada mais é mutável. */
export function isTerminalStatus(raw: string | null | undefined): boolean {
  const status = normalizeOrderStatus(raw);
  return status !== null && TERMINAL.includes(status);
}

export interface OrderEditContext {
  status: string | null | undefined;
  /** `""` quando não há motorista atribuído (errata BR). */
  driverId?: string | null;
  /** Bônus já aplicado, em reais — usado na guarda `ERR_INVALID_TIPS`. */
  currentPriorityFee?: number;
  /** Quando o motorista aceitou (entrada em `ON_GOING`); habilita a janela de troca. */
  driverMatchedAt?: string | Date | null;
  /** Relógio injetável (testes); padrão: agora. */
  now?: Date;
}

/** A Lalamove só aceita troca de motorista 15 min após o aceite (doc v3, Change Driver). */
export const CHANGE_DRIVER_MIN_WAIT_MINUTES = 15;

/** Teto operacional de bônus definido pelo hub (política interna). */
export const MAX_PRIORITY_FEE_BRL = 500;

/**
 * Avalia uma operação contra o estado atual do pedido.
 *
 * Regras (v3 BR):
 *  - `edit`: apenas após atribuição do motorista e antes da coleta. Durante
 *    `ASSIGNING_DRIVER` a Lalamove responde `ERR_ORDER_EDIT`.
 *  - `cancel`: permitido até a coleta; depois responde `ERR_CANCELLATION`.
 *  - `priorityFee`: só antes de um motorista aceitar (`ASSIGNING_DRIVER`);
 *    depois a Lalamove responde `ERR_INVALID_ORDER_STATUS`. O valor só pode
 *    ser aumentado, caso contrário `ERR_INVALID_TIPS`.
 *  - `changeDriver`: exige motorista atribuído, coleta ainda não realizada e
 *    15 min desde o aceite; antes disso a Lalamove responde `ERR_CHANGE_DRIVER`.
 *  Fonte: https://developers.lalamove.com/ (Add Priority Fee, Change Driver), conferida em 08/12/2026.
 */
export function evaluateOrderOperation(
  operation: OrderOperation,
  context: OrderEditContext,
): OperationVerdict {
  const status = normalizeOrderStatus(context.status);

  if (status === null) {
    return { allowed: false, reason: 'Status do pedido desconhecido — recarregue os dados.' };
  }

  if (TERMINAL.includes(status)) {
    return { allowed: false, reason: 'O pedido já foi finalizado e não aceita alterações.' };
  }

  const pickedUp = status === 'PICKED_UP' || status === 'DELIVERING';
  const hasDriver = (context.driverId ?? '').trim().length > 0;

  switch (operation) {
    case 'edit':
      if (status === 'ASSIGNING_DRIVER') {
        return {
          allowed: false,
          reason: 'Não é possível editar enquanto a Lalamove procura um motorista.',
          expectedError: 'ERR_ORDER_EDIT',
        };
      }
      if (pickedUp) {
        return {
          allowed: false,
          reason: 'A carga já foi coletada — o pedido não pode mais ser editado.',
          expectedError: 'ERR_ORDER_EDIT',
        };
      }
      return { allowed: true, reason: 'Edição liberada até a coleta da carga.' };

    case 'cancel':
      if (pickedUp) {
        return {
          allowed: false,
          reason: 'Cancelamento indisponível após a coleta. Acione o suporte Lalamove.',
          expectedError: 'ERR_CANCELLATION',
        };
      }
      return { allowed: true, reason: 'Cancelamento permitido até a coleta.' };

    case 'priorityFee':
      if (status !== 'ASSIGNING_DRIVER') {
        return {
          allowed: false,
          reason: 'O bônus só pode ser aplicado enquanto a Lalamove procura motorista.',
          expectedError: 'ERR_INVALID_ORDER_STATUS',
        };
      }
      return { allowed: true, reason: 'Bônus permitido — o valor só pode ser aumentado.' };

    case 'changeDriver':
      if (!hasDriver) {
        return { allowed: false, reason: 'Ainda não há motorista atribuído a este pedido.' };
      }
      if (pickedUp) {
        return {
          allowed: false,
          reason: 'A troca de motorista não é possível após a coleta.',
          expectedError: 'ERR_CHANGE_DRIVER',
        };
      }
      {
        const matchedMs = context.driverMatchedAt
          ? new Date(context.driverMatchedAt).getTime()
          : NaN;
        if (Number.isFinite(matchedMs)) {
          const elapsedMin = ((context.now ?? new Date()).getTime() - matchedMs) / 60_000;
          if (elapsedMin < CHANGE_DRIVER_MIN_WAIT_MINUTES) {
            const faltam = Math.max(1, Math.ceil(CHANGE_DRIVER_MIN_WAIT_MINUTES - elapsedMin));
            return {
              allowed: false,
              reason: `A Lalamove só aceita trocar o motorista 15 min após o aceite — faltam ${faltam} min.`,
              expectedError: 'ERR_CHANGE_DRIVER',
            };
          }
          return { allowed: true, reason: 'Troca de motorista disponível.' };
        }
      }
      return {
        allowed: true,
        reason: 'Troca de motorista disponível a partir de 15 min após o aceite.',
      };

    default:
      return { allowed: false, reason: 'Operação não suportada.' };
  }
}

export interface PriorityFeeValidation {
  valid: boolean;
  /** Valor normalizado em reais quando válido. */
  amount: number | null;
  error: string | null;
}

/**
 * Valida o novo bônus antes da chamada: a Lalamove só aceita incrementos
 * (`ERR_INVALID_TIPS` caso contrário) e o hub impõe teto de R$ 500.
 */
export function validatePriorityFee(raw: string, currentFee = 0): PriorityFeeValidation {
  const normalized = raw.replace(',', '.').trim();
  const amount = Number.parseFloat(normalized);

  if (!normalized || !Number.isFinite(amount)) {
    return { valid: false, amount: null, error: 'Informe um valor numérico para o bônus.' };
  }
  if (amount <= 0) {
    return { valid: false, amount: null, error: 'O bônus deve ser maior que zero.' };
  }
  if (amount <= currentFee) {
    return {
      valid: false,
      amount: null,
      error: `O bônus só pode ser aumentado. Valor atual: ${formatCurrency(currentFee)}.`,
    };
  }
  if (amount > MAX_PRIORITY_FEE_BRL) {
    return {
      valid: false,
      amount: null,
      error: `O bônus máximo permitido é ${formatCurrency(MAX_PRIORITY_FEE_BRL)}.`,
    };
  }

  return { valid: true, amount: Number(amount.toFixed(2)), error: null };
}

/** Parada como o operador ve no modal (dados de `lalamove_stops`). */
export interface EditableStop {
  stopIndex: number;
  stopId?: string | null;
  address: string;
  contactName: string;
  contactPhone: string;
  remarks: string;
}

/** Parada no formato que a v3 devolve no `ORDER_EDITED` (`{ address, name, phone }`). */
export interface StopEditPayload {
  stopIndex: number;
  stopId: string | null;
  address: string;
  name: string;
  phone: string;
  remarks: string;
}

export interface EditOrderValidation {
  valid: boolean;
  error: string | null;
  changedIndexes: number[];
}

const STOP_ADDRESS_MIN = 8;
const STOP_REMARKS_MAX = 200;

/**
 * Valida a edição antes de gastar a chamada: a v3 recusa telefone fora do
 * formato (`ERR_INVALID_FIELD`) e endereco vazio quebra o geocode da parada.
 * Devolve tambem quais paradas mudaram, para o resumo da confirmacao.
 */
export function validateEditOrderStops(
  current: EditableStop[],
  edited: EditableStop[],
): EditOrderValidation {
  const changedIndexes: number[] = [];

  for (const stop of edited) {
    const original = current.find((s) => s.stopIndex === stop.stopIndex);
    if (!original) continue;

    if (
      stop.address !== original.address ||
      stop.contactName !== original.contactName ||
      stop.contactPhone !== original.contactPhone ||
      stop.remarks !== original.remarks
    ) {
      changedIndexes.push(stop.stopIndex);
    }

    if (stop.address.trim().length < STOP_ADDRESS_MIN) {
      return {
        valid: false,
        error: `Parada ${stop.stopIndex + 1}: informe o endereço completo (mínimo ${STOP_ADDRESS_MIN} caracteres).`,
        changedIndexes,
      };
    }
    if (stop.contactName.trim().length < 2) {
      return {
        valid: false,
        error: `Parada ${stop.stopIndex + 1}: informe o nome do contato.`,
        changedIndexes,
      };
    }
    // A edicao reenvia a lista inteira: a mascara gravaria por cima do numero verdadeiro.
    const oculto = stop.contactPhone.includes(TELEFONE_RESTRITO)
      ? 'o telefone'
      : stop.remarks.includes(TELEFONE_RESTRITO)
        ? 'o telefone na observação'
        : null;
    if (oculto) {
      return {
        valid: false,
        error: `Parada ${stop.stopIndex + 1}: ${oculto} está oculto para o seu perfil. Digite o número ou peça a edição a um gerente.`,
        changedIndexes,
      };
    }
    const digits = stop.contactPhone.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 13) {
      return {
        valid: false,
        error: `Parada ${stop.stopIndex + 1}: telefone deve ter DDD + número (10 a 13 dígitos).`,
        changedIndexes,
      };
    }
    if (stop.remarks.trim().length > STOP_REMARKS_MAX) {
      return {
        valid: false,
        error: `Parada ${stop.stopIndex + 1}: observação acima de ${STOP_REMARKS_MAX} caracteres.`,
        changedIndexes,
      };
    }
  }

  if (changedIndexes.length === 0) {
    return { valid: false, error: 'Nada foi alterado.', changedIndexes };
  }

  return { valid: true, error: null, changedIndexes };
}

/**
 * Monta o `stops` do PATCH /v3/orders/{id}. Vai o array inteiro (com o
 * `stopId` de cada parada) porque a v3 substitui a lista, nao faz merge item a
 * item; parada sem `stopId` no banco sai sem o campo para nao enviar `null`.
 */
export function buildEditOrderStopsPatch(edited: EditableStop[]): StopEditPayload[] {
  return [...edited]
    .sort((a, b) => a.stopIndex - b.stopIndex)
    .map((stop) => ({
      stopIndex: stop.stopIndex,
      stopId: stop.stopId ?? null,
      address: stop.address.trim(),
      name: stop.contactName.trim(),
      phone: stop.contactPhone.trim(),
      remarks: stop.remarks.trim(),
    }));
}

