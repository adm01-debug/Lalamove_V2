/**
 * Corridas pedidas pelo Loggi (E284): a lista que espera uma pessoa, a chamada e a chave da chamada automática.
 * O telefone das paradas já chega mascarado para operador; quem decide é o banco.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { mensagemDeErro } from '@/lib/edge-error';
import type { Database } from '@/integrations/supabase/types';

export type CorridaDoLoggi = Database['public']['Views']['corridas_solicitadas_lista']['Row'];
export interface ParadaDoLoggi {
  ordem: number;
  papel: 'coleta' | 'entrega';
  local_nome: string;
  logradouro: string;
  numero: string;
  bairro: string;
  cidade: string;
}
export interface DesfechoDaCorrida {
  situacao: 'chamada' | 'devolvida' | 'conferir' | 'chamando' | 'aguardando';
  motivo?: string;
  preco?: number;
}

const LISTA = ['corridas-do-loggi', 'lista'] as const;
const CHAVE = ['corridas-do-loggi', 'automatica'] as const;

export function useCorridasDoLoggi() {
  return useQuery({
    queryKey: LISTA,
    queryFn: async (): Promise<CorridaDoLoggi[]> => {
      const { data, error } = await supabase
        .from('corridas_solicitadas_lista')
        .select('id,loggi_corrida_id,tipo,solicitada_em,veiculo,volumes,peso_kg,valor_declarado,valor_maximo,retirar_a_partir_de,concluir_ate,situacao,pendencias,motivo,preco,lalamove_id,situacao_em,paradas')
        .order('solicitada_em', { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
    refetchInterval: 30_000,
  });
}

export function useDecidirCorrida() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async (v: { corridaId: string; decisao: 'chamar' | 'devolver' }): Promise<DesfechoDaCorrida> => {
      const { data, error } = await supabase.functions.invoke('lalamove-api', { body: { action: 'corrida-solicitada', ...v } });
      if (error) throw new Error(await mensagemDeErro(error, 'Não foi possível resolver a corrida'));
      return (data as { data: DesfechoDaCorrida }).data;
    },
    onSettled: () => cliente.invalidateQueries({ queryKey: LISTA }),
  });
}

export function useCorridaAutomatica() {
  const cliente = useQueryClient();
  const consulta = useQuery({
    queryKey: CHAVE,
    queryFn: async () => {
      const { data, error } = await supabase.from('corrida_automatica').select('ligada,teto_sem_aprovacao,alterada_em').eq('id', 1).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const definir = useMutation({
    mutationFn: async (ligada: boolean) => {
      const { error } = await supabase.rpc('corrida_automatica_definir', { p_ligada: ligada });
      if (error) throw error;
    },
    onSettled: () => cliente.invalidateQueries({ queryKey: CHAVE }),
  });
  return { ...consulta, definir };
}
