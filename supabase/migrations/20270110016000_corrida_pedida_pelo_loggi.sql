-- Corrida pedida pelo Loggi (E284): guardar o pedido, conferir, chamar e devolver o andamento.
--
-- O QUE FAZ
--   * `corridas_solicitadas`: um pedido por `loggi_corrida_id`, com os ids que o Loggi mandou. O `id` daqui vira o id do
--     pedido em `lalamove_orders`, entao o Loggi recebe um numero so do comeco ao fim.
--   * `eventos_tratador_do_sistema`: o barramento entrega `corrida.solicitada` e ele guarda. O mesmo aviso duas vezes nao
--     muda nada.
--   * `corrida_automatica`: chave de liga e desliga e o teto sem aprovacao. Comeca DESLIGADA: o pedido espera uma pessoa.
--   * `corridas_solicitadas_lista`: o que a tela le. Telefone inteiro so para administrador e gerente.
--
-- O QUE NAO FAZ: nao chama corrida, nao gasta e nao envia aviso. Quem chama e a `lalamove-api`, e so com a chave ligada
-- ou com o clique de uma pessoa.
--
-- Contrato: `corrida.solicitada` v1 e `corrida.status` v1 do kit promo-tarefas. Depende da 20270110012000 (mascara).
-- Rodar de novo da o mesmo resultado. Reversao: supabase/rollbacks/20270110016000_corrida_pedida_pelo_loggi.sql

DO $$
BEGIN
  IF to_regprocedure('public.mascarar_telefones_json(jsonb)') IS NULL THEN
    RAISE EXCEPTION 'Aplique antes a 20270110012000 (mascara de telefone).';
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 1. O pedido
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.corridas_solicitadas (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  loggi_corrida_id    text NOT NULL UNIQUE CHECK (length(btrim(loggi_corrida_id)) > 0),
  evento_id           uuid,
  ids                 jsonb NOT NULL,
  tipo                text NOT NULL CHECK (tipo IN ('coleta', 'entrega', 'devolucao', 'transferencia')),
  solicitada_em       timestamptz NOT NULL,
  paradas             jsonb NOT NULL CHECK (jsonb_typeof(paradas) = 'array' AND jsonb_array_length(paradas) >= 2),
  veiculo             text CHECK (veiculo IN ('moto', 'carro', 'utilitario', 'van', 'caminhao')),
  volumes             integer,
  peso_kg             numeric,
  valor_declarado     numeric,
  valor_maximo        numeric CHECK (valor_maximo >= 0),
  retirar_a_partir_de timestamptz,
  concluir_ate        timestamptz,
  -- aguardando: na lista. chamando: alguem reservou e a chamada esta em andamento; se parar aqui, uma pessoa confere no
  -- aplicativo antes de chamar de novo. conferir: falta algo ou a Lalamove recusou. chamada e devolvida: fim.
  situacao            text NOT NULL DEFAULT 'aguardando'
                      CHECK (situacao IN ('aguardando', 'chamando', 'conferir', 'chamada', 'devolvida')),
  pendencias          text[] NOT NULL DEFAULT '{}',
  motivo              text,
  preco               numeric,
  lalamove_id         text,
  decidida_por        uuid,
  situacao_em         timestamptz NOT NULL DEFAULT now(),
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_corridas_solicitadas_abertas ON public.corridas_solicitadas (solicitada_em)
  WHERE situacao IN ('aguardando', 'chamando', 'conferir');
COMMENT ON TABLE public.corridas_solicitadas IS
  'Corridas pedidas pelo Loggi. Nome e telefone das paradas ficam so aqui: a tela le corridas_solicitadas_lista.';

DROP TRIGGER IF EXISTS trg_corridas_solicitadas_updated_at ON public.corridas_solicitadas;
CREATE TRIGGER trg_corridas_solicitadas_updated_at BEFORE UPDATE ON public.corridas_solicitadas
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- So o servidor le e grava, e ninguem apaga.
ALTER TABLE public.corridas_solicitadas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.corridas_solicitadas FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON public.corridas_solicitadas TO service_role;
DROP POLICY IF EXISTS "servidor cuida das corridas pedidas" ON public.corridas_solicitadas;
CREATE POLICY "servidor cuida das corridas pedidas" ON public.corridas_solicitadas FOR ALL TO service_role
  USING (true) WITH CHECK (true);

-- ---------------------------------------------------------------------------
-- 2. Chave de liga e desliga, com quem mudou
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.corrida_automatica (
  id                 smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  ligada             boolean NOT NULL DEFAULT false,
  -- Vale quando o Loggi nao manda `valor_maximo` e uma pessoa chama. Regra do dono: ate R$ 150 sem aprovacao.
  teto_sem_aprovacao numeric NOT NULL DEFAULT 150 CHECK (teto_sem_aprovacao >= 0),
  alterada_por       uuid,
  alterada_em        timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.corrida_automatica (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
ALTER TABLE public.corrida_automatica ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.corrida_automatica FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.corrida_automatica TO authenticated, service_role;
DROP POLICY IF EXISTS "operacao le a chave da corrida automatica" ON public.corrida_automatica;
CREATE POLICY "operacao le a chave da corrida automatica" ON public.corrida_automatica FOR SELECT TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role) OR public.has_role((SELECT auth.uid()), 'manager'::public.app_role)
      OR public.has_role((SELECT auth.uid()), 'operator'::public.app_role));
DROP POLICY IF EXISTS "servidor le a chave da corrida automatica" ON public.corrida_automatica;
CREATE POLICY "servidor le a chave da corrida automatica" ON public.corrida_automatica FOR SELECT TO service_role USING (true);

CREATE TABLE IF NOT EXISTS public.corrida_automatica_historico (
  id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ligada             boolean NOT NULL,
  teto_sem_aprovacao numeric NOT NULL,
  alterada_por       uuid,
  alterada_em        timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.corrida_automatica_historico ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.corrida_automatica_historico FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.corrida_automatica_historico TO authenticated;
DROP POLICY IF EXISTS "administrador le o historico da corrida automatica" ON public.corrida_automatica_historico;
CREATE POLICY "administrador le o historico da corrida automatica" ON public.corrida_automatica_historico FOR SELECT TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

-- So administrador com segundo fator: ligar isto passa a gastar sozinho.
CREATE OR REPLACE FUNCTION public.corrida_automatica_definir(p_ligada boolean, p_teto numeric DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_teto numeric;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin'::public.app_role) OR NOT coalesce(public.is_aal2(), false) THEN
    RAISE EXCEPTION 'So administrador com o segundo fator muda esta chave' USING ERRCODE = '42501';
  END IF;
  IF p_ligada IS NULL OR p_teto < 0 THEN
    RAISE EXCEPTION 'Valor invalido' USING ERRCODE = '22023';
  END IF;
  UPDATE public.corrida_automatica
     SET ligada = p_ligada, teto_sem_aprovacao = coalesce(p_teto, teto_sem_aprovacao), alterada_por = auth.uid(), alterada_em = now()
   WHERE id = 1
  RETURNING teto_sem_aprovacao INTO v_teto;
  INSERT INTO public.corrida_automatica_historico (ligada, teto_sem_aprovacao, alterada_por) VALUES (p_ligada, v_teto, auth.uid());
END;
$$;
REVOKE ALL ON FUNCTION public.corrida_automatica_definir(boolean, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.corrida_automatica_definir(boolean, numeric) TO authenticated;

-- ---------------------------------------------------------------------------
-- 3. O que a tela le
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.corridas_solicitadas_lista WITH (security_invoker = false) AS
SELECT c.id, c.loggi_corrida_id, c.tipo, c.solicitada_em, c.veiculo, c.volumes, c.peso_kg, c.valor_declarado, c.valor_maximo,
       c.retirar_a_partir_de, c.concluir_ate, c.situacao, c.pendencias, c.motivo, c.preco, c.lalamove_id, c.situacao_em,
       CASE WHEN g.gerencia THEN c.paradas ELSE public.mascarar_telefones_json(c.paradas) END AS paradas
  FROM public.corridas_solicitadas c
 CROSS JOIN LATERAL (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
                         OR public.has_role((SELECT auth.uid()), 'manager'::public.app_role) AS gerencia) g
 WHERE g.gerencia OR public.has_role((SELECT auth.uid()), 'operator'::public.app_role);
REVOKE ALL ON public.corridas_solicitadas_lista FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.corridas_solicitadas_lista TO authenticated;
COMMENT ON VIEW public.corridas_solicitadas_lista IS
  'Corridas pedidas pelo Loggi, para a tela. Decide pelo papel de quem consulta: manter security_invoker = false.';

-- ---------------------------------------------------------------------------
-- 4. Fila de trabalho: um tipo novo
-- ---------------------------------------------------------------------------
ALTER TABLE public.job_queue DROP CONSTRAINT IF EXISTS job_queue_type_check;
ALTER TABLE public.job_queue ADD CONSTRAINT job_queue_type_check
  CHECK (type IN ('webhook', 'notification', 'evaluation', 'email', 'whatsapp', 'slack', 'lalamove_sync', 'pod_fetch', 'geo_backfill',
                  'route_plan', 'eta_refresh', 'message_fallback', 'corrida_solicitada'));

-- ---------------------------------------------------------------------------
-- 5. Entrada do barramento
-- ---------------------------------------------------------------------------
-- O que impede a corrida de ser chamada sem uma pessoa olhar.
CREATE OR REPLACE FUNCTION public.corrida_solicitada_pendencias(p_dados jsonb)
RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT array_remove(ARRAY[
    CASE WHEN p_dados->>'veiculo' IS NULL THEN 'sem_veiculo' END,
    CASE WHEN p_dados->>'valor_maximo' IS NULL THEN 'sem_valor_maximo' END,
    CASE WHEN EXISTS (SELECT 1 FROM jsonb_array_elements(p_dados->'paradas') p
                       WHERE nullif(btrim(coalesce(p->>'contato_nome', '')), '') IS NULL
                          OR length(regexp_replace(coalesce(p->>'contato_telefone', ''), '\D', '', 'g')) NOT BETWEEN 10 AND 13) THEN 'sem_contato' END,
    CASE WHEN p_dados->'paradas'->0->>'papel' IS DISTINCT FROM 'coleta' THEN 'primeira_parada_nao_e_coleta' END
  ], NULL);
$$;
REVOKE ALL ON FUNCTION public.corrida_solicitada_pendencias(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.corrida_solicitada_pendencias(jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.corrida_solicitada_receber(p_evento_id uuid, p_ids jsonb, p_dados jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_loggi   text := nullif(btrim(coalesce(p_ids->>'loggi_corrida_id', '')), '');
  v_falta   text[] := public.corrida_solicitada_pendencias(p_dados);
  v_id      uuid;
BEGIN
  IF v_loggi IS NULL THEN
    RAISE EXCEPTION 'corrida.solicitada sem loggi_corrida_id';
  END IF;
  -- Aviso que ficou preso e chegou tarde nao vira corrida sozinho.
  IF coalesce((p_dados->>'retirar_a_partir_de')::timestamptz, (p_dados->>'solicitada_em')::timestamptz) < now() - interval '2 hours' THEN
    v_falta := v_falta || 'pedido_antigo'::text;
  END IF;
  INSERT INTO public.corridas_solicitadas
    (loggi_corrida_id, evento_id, ids, tipo, solicitada_em, paradas, veiculo, volumes, peso_kg, valor_declarado, valor_maximo,
     retirar_a_partir_de, concluir_ate, situacao, pendencias)
  VALUES
    (v_loggi, p_evento_id, p_ids, p_dados->>'tipo', (p_dados->>'solicitada_em')::timestamptz,
     (SELECT jsonb_agg(p ORDER BY (p->>'ordem')::int) FROM jsonb_array_elements(p_dados->'paradas') p),
     p_dados->>'veiculo', (p_dados->>'volumes')::int, (p_dados->>'peso_kg')::numeric, (p_dados->>'valor_declarado')::numeric,
     (p_dados->>'valor_maximo')::numeric, (p_dados->>'retirar_a_partir_de')::timestamptz, (p_dados->>'concluir_ate')::timestamptz,
     CASE WHEN cardinality(v_falta) > 0 THEN 'conferir' ELSE 'aguardando' END, v_falta)
  ON CONFLICT (loggi_corrida_id) DO NOTHING
  RETURNING id INTO v_id;
  -- Repetido: fica como estava. Nada de segunda chamada.
  IF v_id IS NULL OR cardinality(v_falta) > 0 THEN
    RETURN v_id;
  END IF;
  -- Uma tentativa so: se a chamada parar no meio, quem decide e uma pessoa.
  INSERT INTO public.job_queue (type, payload, status, priority, max_attempts, dedup_key)
  SELECT 'corrida_solicitada', jsonb_build_object('corrida_id', v_id), 'pending', 1, 1, 'corrida_solicitada:' || v_id
    FROM public.corrida_automatica a WHERE a.id = 1 AND a.ligada;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.corrida_solicitada_receber(uuid, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.corrida_solicitada_receber(uuid, jsonb, jsonb) TO service_role;

-- O kit chama esta funcao em todo aviso recebido (evento_inbox_processar). Falha vira linha em evento_inbox_erros.
CREATE OR REPLACE FUNCTION public.eventos_tratador_do_sistema(p_evento_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  e public.evento_inbox%rowtype;
BEGIN
  SELECT * INTO e FROM public.evento_inbox WHERE evento_id = p_evento_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  IF e.tipo = 'corrida.solicitada' THEN
    RETURN jsonb_build_object('resultado', CASE WHEN public.corrida_solicitada_receber(e.evento_id, coalesce(e.ids, '{}'::jsonb), e.dados) IS NULL
                                                THEN 'REPETIDO' ELSE 'OK' END);
  ELSIF e.tipo = 'kit.rota.teste' THEN
    RETURN jsonb_build_object('resultado', 'OK');
  END IF;
  RETURN jsonb_build_object('resultado', 'IGNORADO', 'sem_tratador', true);
END;
$$;
REVOKE ALL ON FUNCTION public.eventos_tratador_do_sistema(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.eventos_tratador_do_sistema(uuid) TO service_role;

-- ---------------------------------------------------------------------------
-- 6. Envio da volta: a cada minuto, so com destino ligado e com o segredo no cofre. Sem os dois, nao chama nada.
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('cron.job') IS NULL OR to_regnamespace('net') IS NULL OR to_regclass('vault.decrypted_secrets') IS NULL THEN
    RETURN; -- banco de teste sem agendador
  END IF;
  PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'eventos-despachante-1m';
  PERFORM cron.schedule('eventos-despachante-1m', '* * * * *', $cron$
    SELECT net.http_post(
      url := 'https://iecgydonctmabiijadsf.supabase.co/functions/v1/eventos-despachante',
      headers := jsonb_build_object('Content-Type', 'application/json',
        'x-cron-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'promo_eventos_cron_secret')),
      body := '{}'::jsonb)
     WHERE EXISTS (SELECT 1 FROM public.evento_destinos d WHERE d.ativo)
       AND EXISTS (SELECT 1 FROM vault.decrypted_secrets s WHERE s.name = 'promo_eventos_cron_secret')
  $cron$);
END $$;
