-- Item 557 (AI-2.2) - a cotacao deixa de desaparecer.
--
-- Antes: `case 'quotation'` em `lalamove-api/index.ts` chamava a Lalamove e
-- devolvia a resposta. Nada era gravado. Se o operador fechasse a tela, a
-- cotacao e o preco se perdiam; e ninguem sabia quando ela expirava - a
-- Lalamove devolve `expiresAt` (5 min) e isso era descartado.
--
-- Agora cada cotacao vira uma linha com status QUOTED, a validade e os pontos
-- de parada. Com isso: (a) o operador retoma de onde parou, (b) a tela consegue
-- avisar antes de expirar, (c) da para medir conversao cotacao -> pedido.
--
-- Nada aqui altera `lalamove_orders`: a cotacao e independente do pedido e
-- vira `order_id` so quando o pedido e realmente criado.

CREATE TABLE IF NOT EXISTS public.lalamove_quotations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_id text NOT NULL UNIQUE,
  service_type text NOT NULL,
  status text NOT NULL DEFAULT 'QUOTED'
    CHECK (status IN ('QUOTED', 'CONSUMED', 'EXPIRED')),
  total_fee numeric(12, 2),
  currency text NOT NULL DEFAULT 'BRL',
  expires_at timestamptz NOT NULL,
  stops jsonb NOT NULL DEFAULT '[]'::jsonb,
  price_breakdown jsonb,
  distance jsonb,
  request_payload jsonb,
  order_id uuid REFERENCES public.lalamove_orders(id) ON DELETE SET NULL,
  consumed_at timestamptz,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.lalamove_quotations IS
  'Item 557 (AI-2.2): cotacao persistida com validade e stops. Nasce ao chamar a acao `quotation` e vence em `expires_at` (5 min na Lalamove).';

COMMENT ON COLUMN public.lalamove_quotations.status IS
  'QUOTED = na tela; CONSUMED = virou pedido; EXPIRED = passou de expires_at sem uso.';

-- A tela filtra por validade e a limpeza roda por data.
CREATE INDEX IF NOT EXISTS idx_lalamove_quotations_expires_at
  ON public.lalamove_quotations (expires_at DESC);

CREATE INDEX IF NOT EXISTS idx_lalamove_quotations_status_created
  ON public.lalamove_quotations (status, created_at DESC);

-- Leitura: operador ve as proprias; admin e manager veem todas.
ALTER TABLE public.lalamove_quotations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS lalamove_quotations_select ON public.lalamove_quotations;
CREATE POLICY lalamove_quotations_select
  ON public.lalamove_quotations
  FOR SELECT
  TO authenticated
  USING (
    created_by = (SELECT auth.uid())
    OR public.has_role((SELECT auth.uid()), 'admin')
    OR public.has_role((SELECT auth.uid()), 'manager')
  );

GRANT SELECT ON public.lalamove_quotations TO authenticated;
GRANT ALL ON public.lalamove_quotations TO service_role;

-- Toda escrita acontece pela edge (service_role); authenticated nao escreve.

-- Marca vencida sem depender de job: a leitura da tela ja mostra expirada por
-- `expires_at < now()`; esta funcao existe para relatorio e limpeza.
CREATE OR REPLACE FUNCTION public.marcar_cotacoes_vencidas()
RETURNS integer
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  WITH vencidas AS (
    UPDATE public.lalamove_quotations
       SET status = 'EXPIRED', updated_at = now()
     WHERE status = 'QUOTED'
       AND expires_at < now()
    RETURNING 1
  )
  SELECT count(*)::integer FROM vencidas;
$$;

REVOKE ALL ON FUNCTION public.marcar_cotacoes_vencidas() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.marcar_cotacoes_vencidas() TO service_role;

-- Selftest: a tabela e a policy existem e a cotacao nasce QUOTED.
DO $$
DECLARE v_status text;
BEGIN
  IF to_regclass('public.lalamove_quotations') IS NULL THEN
    RAISE EXCEPTION 'selftest: lalamove_quotations nao foi criada';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE tablename = 'lalamove_quotations' AND policyname = 'lalamove_quotations_select'
  ) THEN
    RAISE EXCEPTION 'selftest: policy de leitura ausente';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
     WHERE tablename = 'lalamove_quotations' AND indexname = 'idx_lalamove_quotations_expires_at'
  ) THEN
    RAISE EXCEPTION 'selftest: indice de validade ausente';
  END IF;
  SELECT column_default INTO v_status
    FROM information_schema.columns
   WHERE table_name = 'lalamove_quotations' AND column_name = 'status';
  IF v_status IS NULL OR v_status NOT LIKE '%QUOTED%' THEN
    RAISE EXCEPTION 'selftest: status default deveria ser QUOTED, veio %', v_status;
  END IF;
END $$;