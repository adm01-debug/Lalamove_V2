export type barramento_views_t = {
  evento_fila_saude: {
        Row: {
          ativo: boolean | null
          com_erro: number | null
          destino: string | null
          idade_minutos: number | null
          mortos: number | null
          pendentes: number | null
          sem_destino: number | null
        }
        Relationships: []
  },
  evento_fila_motivos: {
        Row: {
          destino: string | null
          mais_antiga: string | null
          motivo: string | null
          quantidade: number | null
        }
        Insert: {
          destino: string | null
          mais_antiga: string | null
          motivo: string | null
          quantidade: number | null
        }
        Update: {
          destino: string | null
          mais_antiga: string | null
          motivo: string | null
          quantidade: number | null
        }
        Relationships: []
  },
  evento_inbox_sem_tratador: {
        Row: {
          mais_antigo: string | null
          mais_recente: string | null
          origem: string | null
          quantidade: number | null
          tipo: string | null
        }
        Relationships: []
  },
  evento_rota_entrada: {
        Row: {
          origem: string | null
          testes_recebidos: number | null
          ultimo_teste_recebido_em: string | null
        }
        Insert: {
          origem: string | null
          testes_recebidos: number | null
          ultimo_teste_recebido_em: string | null
        }
        Update: {
          origem: string | null
          testes_recebidos: number | null
          ultimo_teste_recebido_em: string | null
        }
        Relationships: []
  },
  evento_rota_saude: {
        Row: {
          ativo: boolean | null
          destino: string | null
          situacao: string | null
          ultima_entrega_real_em: string | null
          ultimo_teste_em: string | null
          ultimo_teste_entregue_em: string | null
          ultimo_teste_erro: string | null
          ultimo_teste_status: string | null
        }
        Insert: {
          ativo: boolean | null
          destino: string | null
          situacao: string | null
          ultima_entrega_real_em: string | null
          ultimo_teste_em: string | null
          ultimo_teste_entregue_em: string | null
          ultimo_teste_erro: string | null
          ultimo_teste_status: string | null
        }
        Update: {
          ativo: boolean | null
          destino: string | null
          situacao: string | null
          ultima_entrega_real_em: string | null
          ultimo_teste_em: string | null
          ultimo_teste_entregue_em: string | null
          ultimo_teste_erro: string | null
          ultimo_teste_status: string | null
        }
        Relationships: []
  },
};
