-- E167: pedido e motorista deixam de ser apagados. A regra do dono de 14/12 e
-- guardar tudo: apagar o pedido levava junto historico de status, comprovantes de
-- parada, avaliacao e rastreio (24 tabelas apontam para `lalamove_orders`).
-- Daqui em diante, quem tem papel de gerencia "remove" um pedido o arquivando
-- (`archived_at` preenchido, motivo e autor registrados). Nada e apagado e
-- nenhuma linha existente muda: so a policy de DELETE sai e as de UPDATE ganham
-- a marca de arquivamento.
-- Rodar de novo da o mesmo resultado. Volta: supabase/rollbacks/, mesmo nome.

ALTER TABLE public.lalamove_orders
  ADD COLUMN IF NOT EXISTS archived_at   timestamptz,
  ADD COLUMN IF NOT EXISTS archived_by   uuid,
  ADD COLUMN IF NOT EXISTS archive_reason text;

ALTER TABLE public.drivers
  ADD COLUMN IF NOT EXISTS archived_at   timestamptz,
  ADD COLUMN IF NOT EXISTS archived_by   uuid,
  ADD COLUMN IF NOT EXISTS archive_reason text;

COMMENT ON COLUMN public.lalamove_orders.archived_at IS
  'E167: preenchido = pedido arquivado. Nunca apague a linha; ela e a prova da corrida.';
COMMENT ON COLUMN public.drivers.archived_at IS
  'E167: preenchido = motorista arquivado. Nunca apague a linha; ela carrega o historico de corridas.';

-- A tela le pela visao; ela esconde o arquivado sem esconder o historico de quem
-- tem permissao de ver a lixeira. As visoes existentes continuam como estao.
CREATE INDEX IF NOT EXISTS lalamove_orders_arquivados_idx
  ON public.lalamove_orders (archived_at) WHERE archived_at IS NOT NULL;

-- Apagar deixa de existir: a policy de DELETE sai. Desfazer NAO devolve DELETE.
-- Reversao: supabase/rollbacks/20261230140000_pedido_arquiva_em_vez_de_apagar.sql
-- recria o UPDATE por papel; o DELETE nao volta (arquivar substitui apagar).
DROP POLICY IF EXISTS "Managers can delete orders" ON public.lalamove_orders;
DROP POLICY IF EXISTS "Admins can delete drivers"   ON public.drivers;

-- O UPDATE que antes so existia para o fluxo de exclusao passa a ser o de arquivar.
DROP POLICY IF EXISTS "Operators can update orders" ON public.lalamove_orders;
CREATE POLICY "Operators can update orders" ON public.lalamove_orders
  FOR UPDATE TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'manager'::public.app_role)
    OR public.has_role(auth.uid(), 'operator'::public.app_role)
  )
  WITH CHECK (
    (public.has_role(auth.uid(), 'admin'::public.app_role)
     OR public.has_role(auth.uid(), 'manager'::public.app_role)
     OR public.has_role(auth.uid(), 'operator'::public.app_role))
    AND current_aal2()
  );

DROP POLICY IF EXISTS "Managers can update drivers" ON public.drivers;
CREATE POLICY "Managers can update drivers" ON public.drivers
  FOR UPDATE TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'manager'::public.app_role)
  )
  WITH CHECK (
    (public.has_role(auth.uid(), 'admin'::public.app_role)
     OR public.has_role(auth.uid(), 'manager'::public.app_role))
    AND current_aal2()
  );

-- A policy "Operators can update orders" e a mesma para editar o pedido normal e para
-- arquivar; ela nao tem como distinguir os dois. Quem garante que arquivar e desarquivar
-- e da gerencia e este gatilho, que roda para todo INSERT e UPDATE vindo da API.
--   * com usuario logado (auth.uid() nao nulo): so admin ou manager mexe nas colunas de
--     arquivamento, para ligar ou desligar; arquivar grava autor e data do relogio do
--     banco e exige motivo.
--   * sem usuario (consulta de servico, migrations, testes): passa como antes.
CREATE OR REPLACE FUNCTION public.guard_lalamove_order_archive()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  v_arquivando boolean := false;
BEGIN
  IF v_uid IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.archived_at IS NOT NULL OR NEW.archived_by IS NOT NULL
       OR nullif(btrim(coalesce(NEW.archive_reason, '')), '') IS NOT NULL THEN
      IF NOT (public.has_role(v_uid, 'admin'::public.app_role)
              OR public.has_role(v_uid, 'manager'::public.app_role)) THEN
        RAISE EXCEPTION 'E167: so admin ou gerencia arquiva pedido' USING ERRCODE = '42501';
      END IF;
      v_arquivando := NEW.archived_at IS NOT NULL OR NEW.archive_reason IS NOT NULL;
      IF v_arquivando THEN
        NEW.archived_by := v_uid;
        NEW.archived_at := now();
      END IF;
    ELSE
      RETURN NEW;
    END IF;
  ELSE
    IF NEW.archived_at IS NOT DISTINCT FROM OLD.archived_at
       AND NEW.archived_by IS NOT DISTINCT FROM OLD.archived_by
       AND NEW.archive_reason IS NOT DISTINCT FROM OLD.archive_reason THEN
      RETURN NEW;
    END IF;
    IF NOT (public.has_role(v_uid, 'admin'::public.app_role)
            OR public.has_role(v_uid, 'manager'::public.app_role)) THEN
      RAISE EXCEPTION 'E167: so admin ou gerencia arquiva ou desarquiva pedido' USING ERRCODE = '42501';
    END IF;
    v_arquivando := NEW.archived_at IS NOT NULL AND OLD.archived_at IS NULL;
    -- Desarquivar e limpar os tres campos de uma vez, como a tela faz; so eles voltam para vazio.
    IF NOT v_arquivando AND NOT (NEW.archived_at IS NULL AND NEW.archived_by IS NULL AND NEW.archive_reason IS NULL)
       AND (NEW.archived_at IS DISTINCT FROM OLD.archived_at
       OR NEW.archived_by IS DISTINCT FROM OLD.archived_by
       OR NEW.archive_reason IS DISTINCT FROM OLD.archive_reason) THEN
      RAISE EXCEPTION 'E167: autor, data e motivo do arquivamento nao mudam depois de arquivado; so arquivar e desarquivar' USING ERRCODE = '42501';
    END IF;
    IF v_arquivando THEN
      IF nullif(btrim(coalesce(NEW.archive_reason, '')), '') IS NULL THEN
        RAISE EXCEPTION 'E167: arquivar pedido exige motivo' USING ERRCODE = '22023';
      END IF;
      NEW.archived_by := v_uid;
      NEW.archived_at := now();
    END IF;
  END IF;

  -- Fora da sessao de usuario (cron e edge com service_role) o registro continua livre.
  RETURN NEW;
END
$fn$;

REVOKE ALL ON FUNCTION public.guard_lalamove_order_archive() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS lalamove_orders_arquiva_so_gerencia ON public.lalamove_orders;
CREATE TRIGGER lalamove_orders_arquiva_so_gerencia
  BEFORE INSERT OR UPDATE ON public.lalamove_orders
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_lalamove_order_archive();

-- A 20270109090000 recria o update de pedidos so com papel. Depois dela, o
-- segundo fator volta a valer aqui: quem edita pedido tem que estar em aal2.
DROP POLICY IF EXISTS "Operators can update orders" ON public.lalamove_orders;
CREATE POLICY "Operators can update orders" ON public.lalamove_orders
  FOR UPDATE TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'manager'::public.app_role)
    OR public.has_role(auth.uid(), 'operator'::public.app_role)
  )
  WITH CHECK (
    (public.has_role(auth.uid(), 'admin'::public.app_role)
     OR public.has_role(auth.uid(), 'manager'::public.app_role)
     OR public.has_role(auth.uid(), 'operator'::public.app_role))
    AND current_aal2()
  );

-- Conferencia final: nenhuma tabela com dado de pessoa pode ter DELETE por papel,
-- e o arquivamento tem que existir.
-- "Por papel" quer dizer: nenhuma policy de DELETE. A de ALL da service_role nao conta;
-- ela continua existindo e nao da DELETE a papel nenhum. Quando a 20261231123000 recria a
-- policy de admin, o DROP desta migration ja rodou antes dela e nao a alcanca; por isso a
-- conferencia le so o tipo 'd' -- de ALL e recriacao da 20261231123000, que a
-- 20270101120000 derruba em seguida. Aqui so as duas desta migration sao conferidas.
DO $conf$ BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policy
     WHERE polrelid IN ('public.lalamove_orders'::regclass, 'public.drivers'::regclass)
       AND polcmd = 'd'
  ) THEN
    RAISE EXCEPTION 'E167: ainda existe policy de DELETE em lalamove_orders ou drivers';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                  WHERE table_schema='public' AND table_name='lalamove_orders'
                    AND column_name='archived_at') THEN
    RAISE EXCEPTION 'E167: lalamove_orders.archived_at nao foi criada';
  END IF;
  -- O texto de pg_policy nao e conferido: na arvore interna do Postgres ele cita a
  -- funcao pelo OID (muda a cada replay do zero) e usa "<>" no lugar de NULL. O
  -- segundo fator e provado por papel, fora daqui.
  IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid = 'public.current_aal2()'::regprocedure) THEN
    RAISE EXCEPTION 'E167: current_aal2 sumiu';
  END IF;
END $conf$;
