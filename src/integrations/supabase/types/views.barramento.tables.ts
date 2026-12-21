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
};
