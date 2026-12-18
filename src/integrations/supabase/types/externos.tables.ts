import type { Json } from "../types";

export type externos_t = {
  ext_cargos: {
        Row: {
          id: string
          nome: string
          cbo: string | null
          nivel: string | null
          ativo: boolean
          sincronizado_em: string
        }
        Insert: {
          id: string
          nome: string
          cbo?: string | null
          nivel?: string | null
          ativo?: boolean
          sincronizado_em?: string
        }
        Update: {
          id?: string
          nome?: string
          cbo?: string | null
          nivel?: string | null
          ativo?: boolean
          sincronizado_em?: string
        }
        Relationships: []
  },
  ext_colaboradores: {
        Row: {
          id: string
          nome: string
          nome_social: string | null
          email: string | null
          telefone: string | null
          celular: string | null
          cargo: string | null
          departamento: string | null
          cbo: string | null
          data_admissao: string | null
          data_demissao: string | null
          status: string | null
          foto_url: string | null
          sincronizado_em: string
          atualizado_origem: string | null
        }
        Insert: {
          id: string
          nome: string
          nome_social?: string | null
          email?: string | null
          telefone?: string | null
          celular?: string | null
          cargo?: string | null
          departamento?: string | null
          cbo?: string | null
          data_admissao?: string | null
          data_demissao?: string | null
          status?: string | null
          foto_url?: string | null
          sincronizado_em?: string
          atualizado_origem?: string | null
        }
        Update: {
          id?: string
          nome?: string
          nome_social?: string | null
          email?: string | null
          telefone?: string | null
          celular?: string | null
          cargo?: string | null
          departamento?: string | null
          cbo?: string | null
          data_admissao?: string | null
          data_demissao?: string | null
          status?: string | null
          foto_url?: string | null
          sincronizado_em?: string
          atualizado_origem?: string | null
        }
        Relationships: []
  },
  ext_contatos: {
        Row: {
          id: string
          empresa_id: string | null
          nome: string
          cargo: string | null
          departamento: string | null
          email: string | null
          telefone: string | null
          whatsapp: string | null
          sincronizado_em: string
          atualizado_origem: string | null
        }
        Insert: {
          id: string
          empresa_id?: string | null
          nome: string
          cargo?: string | null
          departamento?: string | null
          email?: string | null
          telefone?: string | null
          whatsapp?: string | null
          sincronizado_em?: string
          atualizado_origem?: string | null
        }
        Update: {
          id?: string
          empresa_id?: string | null
          nome?: string
          cargo?: string | null
          departamento?: string | null
          email?: string | null
          telefone?: string | null
          whatsapp?: string | null
          sincronizado_em?: string
          atualizado_origem?: string | null
        }
        Relationships: []
  },
  ext_departamentos: {
        Row: {
          id: string
          nome: string
          codigo: string | null
          ativo: boolean
          sincronizado_em: string
        }
        Insert: {
          id: string
          nome: string
          codigo?: string | null
          ativo?: boolean
          sincronizado_em?: string
        }
        Update: {
          id?: string
          nome?: string
          codigo?: string | null
          ativo?: boolean
          sincronizado_em?: string
        }
        Relationships: []
  },
  ext_empresas: {
        Row: {
          id: string
          nome: string
          razao_social: string | null
          nome_fantasia: string | null
          cnpj: string | null
          website: string | null
          ramo_atividade: string | null
          status: string | null
          is_customer: boolean
          is_supplier: boolean
          is_carrier: boolean
          sincronizado_em: string
          atualizado_origem: string | null
        }
        Insert: {
          id: string
          nome: string
          razao_social?: string | null
          nome_fantasia?: string | null
          cnpj?: string | null
          website?: string | null
          ramo_atividade?: string | null
          status?: string | null
          is_customer?: boolean
          is_supplier?: boolean
          is_carrier?: boolean
          sincronizado_em?: string
          atualizado_origem?: string | null
        }
        Update: {
          id?: string
          nome?: string
          razao_social?: string | null
          nome_fantasia?: string | null
          cnpj?: string | null
          website?: string | null
          ramo_atividade?: string | null
          status?: string | null
          is_customer?: boolean
          is_supplier?: boolean
          is_carrier?: boolean
          sincronizado_em?: string
          atualizado_origem?: string | null
        }
        Relationships: []
  },
  ext_fornecedores: {
        Row: {
          empresa_id: string
          categoria: string | null
          tipo_fornecedor: string | null
          produtos: string[] | null
          prazo_entrega_medio: number | null
          tem_integracao: boolean | null
          sincronizado_em: string
        }
        Insert: {
          empresa_id: string
          categoria?: string | null
          tipo_fornecedor?: string | null
          produtos?: string[] | null
          prazo_entrega_medio?: number | null
          tem_integracao?: boolean | null
          sincronizado_em?: string
        }
        Update: {
          empresa_id?: string
          categoria?: string | null
          tipo_fornecedor?: string | null
          produtos?: string[] | null
          prazo_entrega_medio?: number | null
          tem_integracao?: boolean | null
          sincronizado_em?: string
        }
        Relationships: []
  },
  ext_transportadoras: {
        Row: {
          empresa_id: string
          tipo_transporte: string | null
          tipo_frete: string | null
          estados_atendidos: string[] | null
          cidades_atendidas: string[] | null
          transportadora_validada: boolean | null
          tabela_frete: Json | null
          sincronizado_em: string
        }
        Insert: {
          empresa_id: string
          tipo_transporte?: string | null
          tipo_frete?: string | null
          estados_atendidos?: string[] | null
          cidades_atendidas?: string[] | null
          transportadora_validada?: boolean | null
          tabela_frete?: Json | null
          sincronizado_em?: string
        }
        Update: {
          empresa_id?: string
          tipo_transporte?: string | null
          tipo_frete?: string | null
          estados_atendidos?: string[] | null
          cidades_atendidas?: string[] | null
          transportadora_validada?: boolean | null
          tabela_frete?: Json | null
          sincronizado_em?: string
        }
        Relationships: []
  },
};
