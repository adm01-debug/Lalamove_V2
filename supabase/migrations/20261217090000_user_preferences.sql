-- ============================================================================
-- Etapa 154 — preferencias do usuario deixam de morar so no navegador
--
-- Causa: tema, idioma, densidade e acessibilidade ficam em localStorage. Quem
-- troca de computador (ou entra em outra aba anonima) volta ao padrao e precisa
-- reconfigurar tudo, sem qualquer aviso.
--
-- Esta tabela guarda o mesmo conteudo em servidor, uma linha por usuario. O
-- localStorage continua como cache local (leitura instantanea antes da rede).
--
-- Aditiva e idempotente: CREATE TABLE IF NOT EXISTS + policy recriada.
--
-- REVERTER: DROP TABLE IF EXISTS public.user_preferences;
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.user_preferences (
  user_id    uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  preferences jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.user_preferences IS
  'Preferencias de UI por usuario (tema, idioma, densidade, acessibilidade). Espelho do localStorage.';
COMMENT ON COLUMN public.user_preferences.preferences IS
  'Objeto livre: { theme: {...}, language: "pt-BR", density: "compact", accessibility: {...} }';

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_preferences TO authenticated;
-- Nao expor a tabela ao anonimo nem por REST.
REVOKE ALL ON public.user_preferences FROM anon;

ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;

-- Cada usuario ve e altera somente a propria linha. Diferente do padrao
-- "authenticated full access" do restante do schema, que deixaria qualquer
-- usuario logado ler a preferencia alheia.
DROP POLICY IF EXISTS "user_preferences do proprio usuario" ON public.user_preferences;
CREATE POLICY "user_preferences do proprio usuario"
  ON public.user_preferences
  FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- updated_at automatico sem depender de trigger externo.
CREATE OR REPLACE FUNCTION public.touch_user_preferences_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_user_preferences_updated_at ON public.user_preferences;
CREATE TRIGGER trg_user_preferences_updated_at
  BEFORE UPDATE ON public.user_preferences
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_user_preferences_updated_at();
