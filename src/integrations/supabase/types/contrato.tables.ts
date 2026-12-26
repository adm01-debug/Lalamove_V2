// tipos deste dominio nao usam Json

export type contrato_t = {
  contacts: {
        Row: {
          address: string | null
          created_at: string
          id: string
          kind: string
          last_used_at: string
          name: string
          owner_id: string
          phone_e164: string
          updated_at: string
          usage_count: number
        }
        Insert: {
          address?: string | null
          created_at?: string
          id?: string
          kind?: string
          last_used_at?: string
          name: string
          owner_id: string
          phone_e164: string
          updated_at?: string
          usage_count?: number
        }
        Update: {
          address?: string | null
          created_at?: string
          id?: string
          kind?: string
          last_used_at?: string
          name?: string
          owner_id?: string
          phone_e164?: string
          updated_at?: string
          usage_count?: number
        }
        Relationships: []
  },
  contract_version_usage: {
        Row: {
          contract_name: string
          contract_version: string
          created_at: string
          deprecated: boolean
          id: string
          last_seen_at: string
          request_count: number
          usage_date: string
        }
        Insert: {
          contract_name: string
          contract_version: string
          created_at?: string
          deprecated?: boolean
          id?: string
          last_seen_at?: string
          request_count?: number
          usage_date?: string
        }
        Update: {
          contract_name?: string
          contract_version?: string
          created_at?: string
          deprecated?: boolean
          id?: string
          last_seen_at?: string
          request_count?: number
          usage_date?: string
        }
        Relationships: []
  },
  contract_version_usage_monthly: {
        Row: {
          contract_name: string
          contract_version: string
          created_at: string
          deprecated: boolean
          id: string
          last_seen_at: string | null
          request_count: number
          updated_at: string
          usage_month: string
        }
        Insert: {
          contract_name: string
          contract_version: string
          created_at?: string
          deprecated?: boolean
          id?: string
          last_seen_at?: string | null
          request_count?: number
          updated_at?: string
          usage_month: string
        }
        Update: {
          contract_name?: string
          contract_version?: string
          created_at?: string
          deprecated?: boolean
          id?: string
          last_seen_at?: string | null
          request_count?: number
          updated_at?: string
          usage_month?: string
        }
        Relationships: []
    }
  contratos_produzidos: {
        Row: {
          chave_negocio: string | null
          criado_em: string
          dono: string
          tipo: string
          versao: number
        }
        Insert: {
          chave_negocio?: string | null
          criado_em?: string
          dono: string
          tipo: string
          versao: number
        }
        Update: {
          chave_negocio?: string | null
          criado_em?: string
          dono?: string
          tipo?: string
          versao?: number
        }
        Relationships: []
  },
};
