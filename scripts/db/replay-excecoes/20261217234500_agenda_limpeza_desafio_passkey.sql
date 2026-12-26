-- erro: column "created_by_ip" does not exist
-- motivo: webauthn_challenges ja existe (20251231124540), o CREATE TABLE IF NOT
-- EXISTS nao faz nada e a coluna so e adicionada em 20270109110000.
ALTER TABLE public.webauthn_challenges ADD COLUMN IF NOT EXISTS created_by_ip inet;
