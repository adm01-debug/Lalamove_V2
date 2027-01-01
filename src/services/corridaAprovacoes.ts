import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/utils/logger';

/**
 * E407 (DD-13): corrida acima do teto ou fora da Grande SP fica pendente ate a
 * Coordenacao de Logistica (papel manager, com 2o fator) aprovar. Tudo aqui
 * passa pelas RPCs — a tabela e fechada para escrita direta pelo navegador.
 */

export type StatusDeAprovacaoDeCorrida = 'pendente' | 'aprovada' | 'recusada' | 'consumida';

export interface AprovacaoDeCorrida {
  id: string;
  idempotencia_key: string;
  valor_cotado: number;
  teto_vigente: number;
  motivo: 'valor' | 'regiao' | 'valor_e_regiao';
  status: StatusDeAprovacaoDeCorrida;
  quotation_id: string | null;
  solicitado_em: string;
  aprovado_em: string | null;
  recusado_em: string | null;
  motivo_recusa: string | null;
  order_id: string | null;
}

export interface TetoDaCorrida {
  valor: number;
  historico: Array<{ valor_anterior: number | null; valor_novo: number; alterado_em: string; motivo: string | null }>;
}

const DESCRICAO_MOTIVO: Record<string, string> = {
  valor: 'Valor acima do teto',
  regiao: 'Fora da Grande SP',
  valor_e_regiao: 'Valor acima do teto e fora da Grande SP',
};

export function descricaoDoMotivo(motivo: string | null | undefined): string {
  return motivo ? (DESCRICAO_MOTIVO[motivo] ?? motivo) : '—';
}

export function formatarReais(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || Number.isNaN(Number(valor))) return '—';
  return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export async function listarAprovacoesDeCorrida(): Promise<AprovacaoDeCorrida[]> {
  const { data, error } = await supabase
    .from('corrida_aprovacoes')
    .select('id, idempotencia_key, valor_cotado, teto_vigente, motivo, status, quotation_id, solicitado_em, aprovado_em, recusado_em, motivo_recusa, order_id')
    .order('solicitado_em', { ascending: false })
    .limit(200);
  if (error) {
    logger.error('Erro ao listar aprovacoes de corrida:', error);
    throw error;
  }
  return (data ?? []) as AprovacaoDeCorrida[];
}

export async function lerTetoDaCorrida(): Promise<TetoDaCorrida> {
  const { data, error } = await supabase.rpc('corrida_teto_vigente');
  if (error) {
    logger.error('Erro ao ler o teto da corrida:', error);
    throw error;
  }
  const { data: hist } = await supabase
    .from('corrida_parametros_historico')
    .select('valor_anterior, valor_novo, alterado_em, motivo')
    .eq('chave', 'teto_corrida_sem_aprovacao')
    .order('alterado_em', { ascending: false })
    .limit(20);
  return { valor: Number(data ?? 0), historico: (hist ?? []) as TetoDaCorrida['historico'] };
}

export async function definirTetoDaCorrida(valor: number, motivo?: string): Promise<number> {
  const { data, error } = await supabase.rpc('corrida_definir_teto', {
    p_valor: valor,
    p_motivo: motivo ?? null,
  });
  if (error) {
    logger.error('Erro ao definir o teto da corrida:', error);
    throw error;
  }
  return Number(data);
}

export async function aprovarCorrida(id: string): Promise<void> {
  const { error } = await supabase.rpc('corrida_aprovar', { p_id: id });
  if (error) {
    logger.error('Erro ao aprovar corrida:', error);
    throw error;
  }
}

export async function recusarCorrida(id: string, motivo?: string): Promise<void> {
  const { error } = await supabase.rpc('corrida_recusar', { p_id: id, p_motivo: motivo ?? null });
  if (error) {
    logger.error('Erro ao recusar corrida:', error);
    throw error;
  }
}
