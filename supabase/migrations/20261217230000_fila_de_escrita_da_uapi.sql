-- B-EDGE-04 (relacionado a AI-4.3r): as acoes de ESCRITA da UAPI nunca
-- funcionaram por esta edge. O gateway `br-uapi.lalamove.com` e assinado e
-- recusa chamada de servidor com `ret 10010 "Gateway signature error"`; so
-- aceita requisicao de dentro de uma pagina de web.lalamove.com. Por isso as
-- LEITURAS ja viraram snapshot coletado no navegador (scripts/uapi-collector),
-- mas `favorite-driver`, `block-driver`, `rate-driver` e `exchange-coupon`
-- continuaram indo direto ao gateway e devolvendo erro em 100% dos cliques.
--
-- A escrita passa a ser pedida, nao executada: a edge valida o papel e grava a
-- intencao aqui; o coletor, que ja roda numa pagina autenticada a cada 30 min,
-- drena a fila e grava o resultado. Assim o botao deixa de mentir — o operador
-- ve "enviado, entra em vigor na proxima coleta" em vez de "falha ao resgatar".
--
-- Um pedido por linha, sem retry infinito: `attempts` sobe a cada ciclo e o
-- pedido passa a `falhou` com o erro cru do gateway, para a tela mostrar o
-- motivo em vez de girar para sempre.

CREATE TABLE IF NOT EXISTS public.lalamove_uapi_write_queue (
  id bigserial PRIMARY KEY,
  -- Acao da edge que originou o pedido (a tela usa para reagir no regresso).
  action text NOT NULL,
  -- Metodo e argumentos do gateway, resolvidos na edge. O coletor so executa:
  -- nenhuma regra de negocio nova mora no script do notebook.
  uapi_method text NOT NULL,
  uapi_args jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pendente',
  attempts smallint NOT NULL DEFAULT 0,
  result jsonb,
  error text,
  requested_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  CONSTRAINT lalamove_uapi_write_queue_status_check
    CHECK (status IN ('pendente', 'processando', 'feito', 'falhou'))
);

COMMENT ON TABLE public.lalamove_uapi_write_queue IS
  'B-EDGE-04: pedidos de escrita da UAPI que o gateway recusa ao servidor. Drenados por scripts/uapi-collector dentro da pagina autenticada.';

-- O coletor busca pendentes e presas em `processando` (ciclo interrompido).
CREATE INDEX IF NOT EXISTS lalamove_uapi_write_queue_pendentes_idx
  ON public.lalamove_uapi_write_queue (status, created_at)
  WHERE status IN ('pendente', 'processando');

ALTER TABLE public.lalamove_uapi_write_queue ENABLE ROW LEVEL SECURITY;

-- Escrita so pela service_role (a edge), que nao depende de politica. Nenhuma
-- policy de INSERT/UPDATE/DELETE para `authenticated`: o navegador nao inventa
-- pedido nem marca o pedido alheio como concluido.
REVOKE ALL ON public.lalamove_uapi_write_queue FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.lalamove_uapi_write_queue TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lalamove_uapi_write_queue TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.lalamove_uapi_write_queue_id_seq TO service_role;

DROP POLICY IF EXISTS "Operational roles can view uapi write queue"
  ON public.lalamove_uapi_write_queue;
CREATE POLICY "Operational roles can view uapi write queue"
  ON public.lalamove_uapi_write_queue
  FOR SELECT
  USING (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'manager')
    OR public.has_role(auth.uid(), 'operator')
    OR public.has_role(auth.uid(), 'viewer')
  );

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public'
       AND tablename = 'lalamove_uapi_write_queue'
       AND cmd IN ('INSERT', 'UPDATE', 'DELETE', 'ALL')
  ) THEN
    RAISE EXCEPTION 'lalamove_uapi_write_queue aceita escrita por sessao de usuario';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public'
       AND tablename = 'lalamove_uapi_write_queue'
       AND cmd = 'SELECT'
  ) THEN
    RAISE EXCEPTION 'lalamove_uapi_write_queue ficou ilegivel para a operacao';
  END IF;
END;
$$;