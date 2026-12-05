-- Etapa 234, parte 2: restringe o vocabulario da coluna. `NOT VALID` + `VALIDATE`
-- em arquivo separado para o lock nao ficar preso durante a varredura. Coluna
-- anulável nao e convertida para enum: CHECK faz o mesmo trabalho sem reescrever
-- a tabela nem quebrar quem grava null.
BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.active_tracking'::regclass
       AND conname  = 'active_tracking_tracking_status_chk'
  ) THEN
    ALTER TABLE public.active_tracking
      ADD CONSTRAINT active_tracking_tracking_status_chk
      CHECK (tracking_status IS NULL OR tracking_status IN ('ACTIVE', 'ENDED')) NOT VALID;
  END IF;
END $$;

ALTER TABLE public.active_tracking
  VALIDATE CONSTRAINT active_tracking_tracking_status_chk;

COMMIT;