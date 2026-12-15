import type { Driver } from '@/types';

export const JANELA_RECENTE_DIAS = 30;

const UM_DIA_MS = 24 * 60 * 60 * 1000;

export interface DriverStats {
  total: number;
  approved: number;
  pending: number;
  blocked: number;
  /** Motoristas cadastrados dentro da janela recente — dado real, não tendência inventada. */
  recent30d: number;
}

const contarStatus = (drivers: Driver[], statuses: string[]) =>
  drivers.filter((d) => statuses.includes(d.status)).length;

/**
 * Item 732: os cards de Motoristas mostravam +5,2% / +12,5% / -8,3% / -15,2%
 * fixos no código. Não existe histórico de status por data no banco, então
 * variação % por status não é calculável — o que existe de verdade é a data de
 * cadastro. Aqui só entra número que sai dos dados.
 */
export function buildDriverStats(drivers: Driver[] | undefined, agora: number = Date.now()): DriverStats {
  const lista = drivers ?? [];
  const limite = agora - JANELA_RECENTE_DIAS * UM_DIA_MS;

  return {
    total: lista.length,
    approved: contarStatus(lista, ['APPROVED']),
    pending: contarStatus(lista, ['PENDING_APPROVAL']),
    blocked: contarStatus(lista, ['BLOCKED', 'BLACKLIST']),
    recent30d: lista.filter((d) => {
      const criado = d.createdAt instanceof Date ? d.createdAt.getTime() : new Date(d.createdAt).getTime();
      return Number.isFinite(criado) && criado >= limite && criado <= agora;
    }).length,
  };
}

/** Participação do status no total, em pontos percentuais inteiros. */
export function participacao(parte: number, total: number): number | null {
  if (total <= 0) return null;
  return Math.round((parte / total) * 100);
}