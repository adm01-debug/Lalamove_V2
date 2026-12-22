-- Resgatado de volume Docker orfao (esquema 3f2a4525c1d5); NAO e migration.
-- Itens: TABLE:lalamove_order_stops, TABLE:geo_events, FUNCTION:f_diag, TRIGGER:tg_nn, TABLE:driver_gps_last, TRIGGER:tg_old, TRIGGER:tg_diag, FUNCTION:f_nn, FUNCTION:f_old
-- Bancos de origem (exemplos): a3cd1509d3cc/postgres (+0)

CREATE FUNCTION public.f_diag() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE v_old int; v_flag int;
BEGIN
  BEGIN v_old := OLD.cycles; EXCEPTION WHEN OTHERS THEN v_old := -999; END;
  BEGIN v_flag := (OLD IS NULL)::int; EXCEPTION WHEN OTHERS THEN v_flag := -999; END;
  NEW.cycles := COALESCE(OLD.cycles, 0) + 1;
  INSERT INTO t_diag VALUES (NEW.id, TG_OP, v_old, NEW.cycles, v_flag);
  RETURN NEW;
END; $$;
CREATE FUNCTION public.f_nn() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  NEW.v := OLD.v + 1;
  RETURN NEW;
END; $$;
CREATE FUNCTION public.f_old() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF OLD.cycles IS NULL THEN NEW.cycles := 1; ELSE NEW.cycles := OLD.cycles + 1; END IF;
  RETURN NEW;
END; $$;
CREATE TABLE public.driver_gps_last (
    driver_id uuid NOT NULL,
    lat double precision,
    lng double precision
);
CREATE TABLE public.geo_events (
    id bigint NOT NULL,
    order_id uuid,
    event_type text,
    payload jsonb,
    created_at timestamp with time zone DEFAULT now()
);
ALTER SEQUENCE public.geo_events_id_seq OWNED BY public.geo_events.id;
CREATE TABLE public.lalamove_order_stops (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid,
    stop_index integer,
    latitude double precision,
    longitude double precision,
    address text
);
ALTER TABLE ONLY public.geo_events ALTER COLUMN id SET DEFAULT nextval('public.geo_events_id_seq'::regclass);
ALTER TABLE ONLY public.driver_gps_last
    ADD CONSTRAINT driver_gps_last_pkey PRIMARY KEY (driver_id);
ALTER TABLE ONLY public.geo_events
    ADD CONSTRAINT geo_events_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.lalamove_order_stops
    ADD CONSTRAINT lalamove_order_stops_pkey PRIMARY KEY (id);
CREATE TRIGGER tg_diag BEFORE INSERT OR UPDATE ON public.t_old FOR EACH ROW EXECUTE FUNCTION public.f_diag();
CREATE TRIGGER tg_nn BEFORE INSERT OR UPDATE ON public.t_nn FOR EACH ROW EXECUTE FUNCTION public.f_nn();
CREATE TRIGGER tg_old BEFORE INSERT OR UPDATE ON public.t_old FOR EACH ROW EXECUTE FUNCTION public.f_old();
