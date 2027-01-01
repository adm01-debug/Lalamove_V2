export type corrida_t = {
  corrida_parametros: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          chave: string
          descricao: string | null
          valor_numerico: number
        }
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          chave: string
          descricao?: string | null
          valor_numerico: number
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          chave?: string
          descricao?: string | null
          valor_numerico?: number
        }
        Relationships: []
    }
  corrida_parametros_historico: {
        Row: {
          alterado_em: string
          alterado_por: string | null
          chave: string
          id: number
          motivo: string | null
          valor_anterior: number | null
          valor_novo: number
        }
        Insert: {
          alterado_em?: string
          alterado_por?: string | null
          chave: string
          id?: never
          motivo?: string | null
          valor_anterior?: number | null
          valor_novo: number
        }
        Update: {
          alterado_em?: string
          alterado_por?: string | null
          chave?: string
          id?: never
          motivo?: string | null
          valor_anterior?: number | null
          valor_novo?: number
        }
        Relationships: []
    }
  corrida_grandesp: {
        Row: {
          lat: number
          lng: number
          municipio_ibge: string
          nome: string
          raio_km: number
          uf: string
        }
        Insert: {
          lat: number
          lng: number
          municipio_ibge: string
          nome: string
          raio_km?: number
          uf?: string
        }
        Update: {
          lat?: number
          lng?: number
          municipio_ibge?: string
          nome?: string
          raio_km?: number
          uf?: string
        }
        Relationships: []
    }
  corrida_aprovacoes: {
        Row: {
          aprovado_em: string | null
          aprovado_por: string | null
          consumido_em: string | null
          id: string
          idempotencia_key: string
          motivo: string
          motivo_recusa: string | null
          order_id: string | null
          quotation_id: string | null
          recusado_em: string | null
          recusado_por: string | null
          solicitado_em: string
          solicitado_por: string | null
          status: string
          teto_vigente: number
          valor_cotado: number
        }
        Insert: {
          aprovado_em?: string | null
          aprovado_por?: string | null
          consumido_em?: string | null
          id?: string
          idempotencia_key: string
          motivo: string
          motivo_recusa?: string | null
          order_id?: string | null
          quotation_id?: string | null
          recusado_em?: string | null
          recusado_por?: string | null
          solicitado_em?: string
          solicitado_por?: string | null
          status?: string
          teto_vigente: number
          valor_cotado: number
        }
        Update: {
          aprovado_em?: string | null
          aprovado_por?: string | null
          consumido_em?: string | null
          id?: string
          idempotencia_key?: string
          motivo?: string
          motivo_recusa?: string | null
          order_id?: string | null
          quotation_id?: string | null
          recusado_em?: string | null
          recusado_por?: string | null
          solicitado_em?: string
          solicitado_por?: string | null
          status?: string
          teto_vigente?: number
          valor_cotado?: number
        }
        Relationships: []
    }
};