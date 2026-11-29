-- Etapa 130 (M-051): o historico do pedido so aceita status que existe.
--
-- A coluna virou `text` em 20261122120100 (migration :55-64) e, sem CHECK, os autores
-- dos eventos que nao mudam status (POD, codigo de entrega, pedido substituido, pedido
-- editado, valor alterado) usaram 'ON_GOING' como valor de preenchimento. A tela lia
-- cada linha como transicao e marcava "fora de ordem" num pedido saudavel; quem audita
-- um atraso le um historico que nao aconteceu.
--
-- A trava impede valor inventado. Evento sem mudanca de estado continua registrado no
-- historico (com o status real do momento) e e reconhecido pela tela pelo motivo
-- (src/lib/lalamoveTimeline.ts, EVENT_ONLY_REASON_PREFIXES).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.lalamove_status_history'::regclass
       AND conname = 'lalamove_status_history_status_vocabulary'
  ) THEN
    ALTER TABLE public.lalamove_status_history
      ADD CONSTRAINT lalamove_status_history_status_vocabulary
      CHECK (status IN (
        'PENDING','QUOTED','ASSIGNING_DRIVER','MATCHED','ACCEPTED','ON_GOING',
        'PICKED_UP','DELIVERING','COMPLETED','CANCELLED','CANCELED','REJECTED','EXPIRED',
        'FAILED','DRIVER_CANCELLED'
      )) NOT VALID;
  END IF;
END $$;

-- NOT VALID: vale para toda escrita nova sem travar a aplicacao caso exista linha
-- historica fora do vocabulario. A validacao pode ser feita depois, apos checar:
--   select distinct status from public.lalamove_status_history
--    where status not in (...lista acima...);

COMMENT ON CONSTRAINT lalamove_status_history_status_vocabulary ON public.lalamove_status_history IS
  'Etapa 130: evento sem mudanca de status nao pode inventar valor (era ON_GOING).';
