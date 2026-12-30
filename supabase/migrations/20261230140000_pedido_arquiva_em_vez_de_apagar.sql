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
  -- pg_policy guarda USING em `polqual` e WITH CHECK em `polwithcheck`; quando os
  -- dois sao iguais o Postgres deixa `polwithcheck` nulo, entao os dois campos sao lidos.
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy
     WHERE polrelid = 'public.lalamove_orders'::regclass
       AND polcmd = 'u'
       AND (polqual::text LIKE '%current_aal2%' OR polwithcheck::text LIKE '%current_aal2%')
  ) THEN
    RAISE EXCEPTION 'E167: update de lalamove_orders ficou sem segundo fator';
  END IF;
END $conf$;
