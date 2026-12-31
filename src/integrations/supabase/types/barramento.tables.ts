import type { Json } from "../types";

export type barramento_t = {
  evento_destinos: {
        Row: {
          ativo: boolean
          criado_em: string
          max_tentativas: number
          nome: string
          nome_chave: string
          segredo_env: string
          tipos: string[]
          url: string
        }
        Insert: {
          ativo?: boolean
          criado_em?: string
          max_tentativas?: number
          nome: string
          nome_chave?: string
          segredo_env: string
          tipos?: string[]
          url: string
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          max_tentativas?: number
          nome?: string
          nome_chave?: string
          segredo_env?: string
          tipos?: string[]
          url?: string
        }
        Relationships: []
  },
  evento_inbox: {
        Row: {
          dados: Json
          evento_id: string
          ids: Json
          motivo: string | null
          ocorrido_em: string | null
          origem: string | null
          processado_em: string | null
          recebido_em: string
          tipo: string
        }
        Insert: {
          dados?: Json
          evento_id: string
          ids?: Json
          motivo?: string | null
          ocorrido_em?: string | null
          origem?: string | null
          processado_em?: string | null
          recebido_em?: string
          tipo: string
        }
        Update: {
          dados?: Json
          evento_id?: string
          ids?: Json
          motivo?: string | null
          ocorrido_em?: string | null
          origem?: string | null
          processado_em?: string | null
          recebido_em?: string
          tipo?: string
        }
        Relationships: []
  },
  evento_publicacao_falha: {
        Row: {
          chave_negocio: string | null
          criado_em: string
          dados: Json | null
          evento_id: string | null
          id: number
          ids: Json | null
          motivo: string
          origem: string | null
          republicado_em: string | null
          tipo: string
          versao: number | null
        }
        Insert: {
          chave_negocio?: string | null
          criado_em?: string
          dados?: Json | null
          evento_id?: string | null
          id?: number
          ids?: Json | null
          motivo: string
          origem?: string | null
          republicado_em?: string | null
          tipo: string
          versao?: number | null
        }
        Update: {
          chave_negocio?: string | null
          criado_em?: string
          dados?: Json | null
          evento_id?: string | null
          id?: number
          ids?: Json | null
          motivo?: string
          origem?: string | null
          republicado_em?: string | null
          tipo?: string
          versao?: number | null
        }
        Relationships: []
  },
  outbox: {
        Row: {
          chave_unica: string
          dados: Json
          evento_id: string
          ids: Json
          ocorrido_em: string
          origem: string
          tipo: string
          versao: number
        }
        Insert: {
          chave_unica: string
          dados?: Json
          evento_id?: string
          ids?: Json
          ocorrido_em?: string
          origem: string
          tipo: string
          versao?: number
        }
        Update: {
          chave_unica?: string
          dados?: Json
          evento_id?: string
          ids?: Json
          ocorrido_em?: string
          origem?: string
          tipo?: string
          versao?: number
        }
        Relationships: []
  },
  outbox_entregas: {
        Row: {
          destino: string
          entregue_em: string | null
          evento_id: string
          proxima_tentativa_em: string
          reservado_em: string | null
          status: string
          tentativas: number
          ultimo_erro: string | null
        }
        Insert: {
          destino: string
          entregue_em?: string | null
          evento_id: string
          proxima_tentativa_em?: string
          reservado_em?: string | null
          status?: string
          tentativas?: number
          ultimo_erro?: string | null
        }
        Update: {
          destino?: string
          entregue_em?: string | null
          evento_id?: string
          proxima_tentativa_em?: string
          reservado_em?: string | null
          status?: string
          tentativas?: number
          ultimo_erro?: string | null
        }
        Relationships: []
  },
  evento_inbox_erros: {
        Row: {
          erro: string
          evento_id: string
          primeiro_em: string
          resolvido_em: string | null
          tentativas: number
          tipo: string
          ultimo_em: string
        }
        Insert: {
          erro: string
          evento_id: string
          primeiro_em?: string
          resolvido_em?: string | null
          tentativas?: number
          tipo: string
          ultimo_em?: string
        }
        Update: {
          erro?: string
          evento_id?: string
          primeiro_em?: string
          resolvido_em?: string | null
          tentativas?: number
          tipo?: string
          ultimo_em?: string
        }
        Relationships: []
  },
};
