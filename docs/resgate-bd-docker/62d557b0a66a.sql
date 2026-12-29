-- Resgatado de volume Docker orfao (esquema 62d557b0a66a); NAO e migration.
-- Itens: TABLE:job_queue2
-- Bancos de origem (exemplos): 6c006a228f52/postgres (+0)

CREATE FUNCTION public.add_job(p_type text, p_payload jsonb, p_priority integer DEFAULT 5, p_max_attempts integer DEFAULT 3, p_dedup_key text DEFAULT NULL::text, p_metadata jsonb DEFAULT '{}'::jsonb) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE v uuid;
BEGIN
  IF p_dedup_key IS NOT NULL THEN
    SELECT id INTO v FROM job_queue2 WHERE dedup_key=p_dedup_key AND status IN ('PENDING','PROCESSING') LIMIT 1;
    IF v IS NOT NULL THEN RETURN v; END IF;
  END IF;
  INSERT INTO job_queue2(type,payload,priority,max_attempts,dedup_key,metadata) VALUES (p_type,p_payload,p_priority,p_max_attempts,p_dedup_key,p_metadata) RETURNING id INTO v;
  RETURN v;
END; $$;
CREATE TABLE public.job_queue2 (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    type text,
    payload jsonb,
    priority integer DEFAULT 5,
    max_attempts integer DEFAULT 3,
    dedup_key text,
    metadata jsonb DEFAULT '{}'::jsonb,
    status text DEFAULT 'PENDING'::text,
    attempts integer DEFAULT 0,
    next_retry_at timestamp with time zone,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now(),
    started_at timestamp with time zone,
    completed_at timestamp with time zone,
    updated_at timestamp with time zone DEFAULT now()
);
ALTER TABLE ONLY public.job_queue2
    ADD CONSTRAINT job_queue2_pkey PRIMARY KEY (id);
