-- E407: corrida ate o teto, na Grande SP, sai sem aprovacao; acima do teto ou fora
-- da Grande SP fica pendente ate a Coordenacao de Logistica aprovar (DD-13).
--
-- O dono respondeu em 15/12/2026 (RESPOSTAS-DO-DONO, pergunta 31): "ate R$ 150 a
-- Logistica contrata sem aprovacao; teto em parametro de tela, valor inicial R$ 150".
-- A DD-12 diz que o Loggi decide e cota, mas nenhum dos dois eixo do criterio esta
-- pronto hoje: o contrato `corrida.solicitada` que o Loggi envia nao tem campo de
-- regiao, e `promo_corrida_do_loggi.valor_maximo` chega nulo nas corridas medidas em
-- 01/01/2027. Entao o parametro nasce aqui, onde a corrida e de fato criada, e a
-- regra vale nos dois caminhos: corrida pedida na tela e corrida pedida pelo Loggi.
--
-- O que esta migration faz:
--   * `corrida_parametros` â€” uma linha com o teto vigente (R$ 150,00). Editavel pela
--     gestao, com trilha em `corrida_parametros_historico` (quem, quando, de, para).
--     A funcao `corrida_teto_vigente()` le a linha para a edge; sem linha, cai no
--     valor inicial, entao nada para de funcionar.
--   * `corrida_aprovacoes` â€” a pendencia: valor cotado, teto vigente, motivo
--     (valor, regiao ou ambos), solicitante, aprovador, horarios e a corrida que
--     nasceu depois da aprovacao. UNIQUE na chave de negocio impede que o mesmo
--     pedido (recotacao ou duplo clique) crie duas pendencias.
--   * `corrida_grandesp` â€” municipios da mesorregiao Metropolitana de Sao Paulo
--     (IBGE 3515), para dizer se a corrida e da Grande SP; com raio de tolerancia
--     para coordenada perto da divisa.
--   * `corrida_avaliar_teto(...)` â€” a decisao num lugar so: valor dentro do teto E
--     todas as paradas na Grande SP = `direto`; senao `pendente` ou `aprovada`,
--     conforme ja exista aprovacao para o mesmo valor. Funcao pura sobre dados que
--     o chamador informa; nao chama a Lalamove e nao grava.
--   * `corrida_aprovar` / `corrida_recusar` â€” quem aprova e a Coordenacao de
--     Logistica (papel manager, o unico existente de coordenacao no sistema), com
--     segundo fator, a mesma regra da escrita sensivel (E166). A aprovacao so vale
--     para o valor da pendencia: cotacao nova acima do teto pede aprovacao de novo.
--   * `corrida_aprovar_e_criar(...)` â€” RPC unica usada pela tela: aprova e, na
--     mesma transacao, reserva a corrida (`aprovacao_consumida`), para que duas
--     aprovacoes simultaneas do mesmo pedido nao chamem a Lalamove duas vezes.
--
-- Seguro repetir. Nao toca em dado de pedido. Prova: supabase/tests/teto_corrida.test.sql.
-- Reversao: supabase/rollbacks/20270102140000_teto_de_corrida_e_aprovacao_por_valor.sql
-- Tira as funcoes do ar (a edge recusa com TETO_INDISPONIVEL); tabelas e dados ficam guardados.
-- Reaplicar esta migration (idempotente) devolve tudo.

-- `public.corrida_uid()` estoura 22P02 quando alguem deixa `request.jwt.claims` como string
-- vazia (service_role na edge, por exemplo): o `->>` recebe '' e o cast para json falha.
-- O usuario do chamador nao e dado de negocio desta migration; se nao da para ler,
-- trata como ninguem.
create or replace function public.corrida_uid()
returns uuid
language sql
stable
set search_path to 'public', 'pg_temp'
as $$
  select case
    when nullif(current_setting('request.jwt.claims', true), '') is null then null::uuid
    else auth.uid()
  end
$$;

grant execute on function public.corrida_uid() to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- -----------------------------------------------------------------------------
-- 1. Parametro: o teto vigente, com trilha de mudanca.
-- -----------------------------------------------------------------------------
create table if not exists public.corrida_parametros (
  chave          text primary key,
  valor_numerico numeric(12,2) not null,
  descricao      text,
  atualizado_em  timestamptz not null default now(),
  atualizado_por uuid,
  constraint corrida_parametros_chave check (chave = btrim(chave) and length(chave) between 1 and 60),
  -- NaN e infinito passam por "> 0" em tipos numeric antigos; o teto precisa ser numero finito.
  constraint corrida_parametros_teto check (valor_numerico > 0 and valor_numerico <> 'NaN'::numeric)
);

insert into public.corrida_parametros (chave, valor_numerico, descricao)
values ('teto_corrida_sem_aprovacao', 150.00,
        'E407/DD-13: acima deste valor a corrida so sai com aprovacao da Coordenacao de Logistica.')
on conflict (chave) do nothing;

alter table public.corrida_parametros enable row level security;
revoke all on public.corrida_parametros from public, anon, authenticated;
grant select on public.corrida_parametros to authenticated;

-- Gestao le o teto (a tela mostra o valor vigente para quem ve a fila); escrita so pela RPC.
drop policy if exists "Gestao le o teto da corrida" on public.corrida_parametros;
create policy "Gestao le o teto da corrida" on public.corrida_parametros
  for select to authenticated
  using (public.has_role(auth.uid(), 'admin'::public.app_role)
      or public.has_role(auth.uid(), 'manager'::public.app_role));

comment on table public.corrida_parametros is
  'E407: parametros da corrida. teto_corrida_sem_aprovacao = valor acima do qual a corrida pede aprovacao (inicial R$ 150,00).';

create table if not exists public.corrida_parametros_historico (
  id              bigint generated always as identity primary key,
  chave           text not null,
  valor_anterior  numeric(12,2),
  valor_novo      numeric(12,2) not null,
  alterado_por    uuid,
  alterado_em     timestamptz not null default now(),
  motivo          text
);

alter table public.corrida_parametros_historico enable row level security;
revoke all on public.corrida_parametros_historico from public, anon, authenticated;
grant select on public.corrida_parametros_historico to authenticated;

-- Sem apagar e sem reescrever: quem mudou o teto e uma pergunta de auditoria.
drop policy if exists "Gestao le a trilha do teto" on public.corrida_parametros_historico;
create policy "Gestao le a trilha do teto" on public.corrida_parametros_historico
  for select to authenticated
  using (public.has_role(auth.uid(), 'admin'::public.app_role)
      or public.has_role(auth.uid(), 'manager'::public.app_role));

comment on table public.corrida_parametros_historico is
  'E407: quem mudou o teto, quando, de quanto para quanto. Append-only pelas permissoes.';

-- Valor inicial usado quando a linha nao existe (banco recem-criado, leitura falhou).
create or replace function public.corrida_teto_inicial()
returns numeric
language sql
immutable
set search_path to 'public', 'pg_temp'
as $$
  select 150.00::numeric(12,2)
$$;

grant execute on function public.corrida_teto_inicial() to anon, authenticated, service_role;

create or replace function public.corrida_teto_vigente()
returns numeric
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  select coalesce(
    (select c.valor_numerico from public.corrida_parametros c
      where c.chave = 'teto_corrida_sem_aprovacao'),
    public.corrida_teto_inicial()
  )
$$;

revoke all on function public.corrida_teto_vigente() from public, anon;
grant execute on function public.corrida_teto_vigente() to authenticated, service_role;

create or replace function public.corrida_definir_teto(
  p_valor numeric,
  p_motivo text default null
)
returns numeric
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_anterior numeric;
  v_novo     numeric(12,2);
begin
  if public.corrida_uid() is null then
    raise exception 'definir o teto exige usuario autenticado' using errcode = '42501';
  end if;
  if not (public.has_role(public.corrida_uid(), 'admin'::public.app_role)
       or public.has_role(public.corrida_uid(), 'manager'::public.app_role)) then
    raise exception 'definir o teto da corrida exige papel admin ou manager' using errcode = '42501';
  end if;
  if not public.current_aal2() then
    raise exception 'definir o teto da corrida exige segundo fator' using errcode = '42501';
  end if;
  -- Numero que nao da para comparar (nulo, NaN, infinito, negativo, zero) nao vira teto.
  if p_valor is null or p_valor <> p_valor or p_valor in ('Infinity'::numeric, '-Infinity'::numeric) then
    raise exception 'teto invalido: informe um numero' using errcode = '22023';
  end if;
  if p_valor <= 0 then
    raise exception 'teto invalido: precisa ser maior que zero' using errcode = '22023';
  end if;
  v_novo := round(p_valor, 2);

  select valor_numerico into v_anterior
    from public.corrida_parametros
   where chave = 'teto_corrida_sem_aprovacao'
   for update;

  if v_anterior is not null and v_anterior = v_novo then
    return v_novo;
  end if;

  insert into public.corrida_parametros (chave, valor_numerico, descricao, atualizado_em, atualizado_por)
  values ('teto_corrida_sem_aprovacao', v_novo,
          'E407/DD-13: acima deste valor a corrida so sai com aprovacao da Coordenacao de Logistica.',
          now(), public.corrida_uid())
  on conflict (chave) do update
     set valor_numerico = excluded.valor_numerico,
         atualizado_em  = now(),
         atualizado_por = public.corrida_uid();

  insert into public.corrida_parametros_historico (chave, valor_anterior, valor_novo, alterado_por, motivo)
  values ('teto_corrida_sem_aprovacao', v_anterior, v_novo, public.corrida_uid(), nullif(btrim(coalesce(p_motivo, '')), ''));

  return v_novo;
end;
$$;

revoke all on function public.corrida_definir_teto(numeric, text) from public, anon;
grant execute on function public.corrida_definir_teto(numeric, text) to authenticated, service_role;
-- 2. Grande SP: municipios da mesorregiao Metropolitana de Sao Paulo (IBGE 3515).
--    A regra e "todas as paradas na Grande SP"; o raio abaixo e so tolerancia de
--    coordenada perto da divisa (a geocodificacao cai no centroide do municipio).
-- -----------------------------------------------------------------------------
create table if not exists public.corrida_grandesp (
  municipio_ibge text primary key,
  nome           text not null,
  uf             text not null default 'SP',
  lat            double precision not null,
  lng            double precision not null,
  raio_km        numeric(6,2) not null default 15,
  constraint corrida_grandesp_lat check (lat between -90 and 90),
  constraint corrida_grandesp_lng check (lng between -180 and 180),
  constraint corrida_grandesp_raio check (raio_km > 0 and raio_km <= 100)
);

alter table public.corrida_grandesp enable row level security;
revoke all on public.corrida_grandesp from public, anon, authenticated;
grant select on public.corrida_grandesp to authenticated;

drop policy if exists "Gestao le os municipios da Grande SP" on public.corrida_grandesp;
create policy "Gestao le os municipios da Grande SP" on public.corrida_grandesp
  for select to authenticated
  using (public.has_role(auth.uid(), 'admin'::public.app_role)
      or public.has_role(auth.uid(), 'manager'::public.app_role));

comment on table public.corrida_grandesp is
  'E407: mesorregiao Metropolitana de Sao Paulo (IBGE 3515). Parada dentro do raio de algum municipio = Grande SP.';


-- -----------------------------------------------------------------------------
-- 3. Pendencia de aprovacao por valor/regiao (E407, DD-13).
--    Nasce quando a corrida nao pode sair direto. A chave e o pedido do
--    operador (idempotencia_key) + valor cotado: recotacao do mesmo pedido
--    reaproveita a pendencia do mesmo valor; valor novo acima do teto pede
--    aprovacao de novo.
-- -----------------------------------------------------------------------------
create table if not exists public.corrida_aprovacoes (
  id               uuid primary key default gen_random_uuid(),
  idempotencia_key text not null,
  valor_cotado     numeric(12,2) not null,
  teto_vigente     numeric(12,2) not null,
  motivo           text not null,
  status           text not null default 'pendente',
  quotation_id     text,
  solicitado_por   uuid,
  solicitado_em    timestamptz not null default now(),
  aprovado_por     uuid,
  aprovado_em      timestamptz,
  recusado_por     uuid,
  recusado_em      timestamptz,
  motivo_recusa    text,
  consumido_em     timestamptz,
  order_id         uuid,
  constraint corrida_aprovacoes_status check (status in ('pendente', 'aprovada', 'recusada', 'consumida')),
  constraint corrida_aprovacoes_motivo check (motivo in ('valor', 'regiao', 'valor_e_regiao')),
  constraint corrida_aprovacoes_valor check (valor_cotado >= 0 and teto_vigente > 0)
);

create unique index if not exists corrida_aprovacoes_chave_pendente
  on public.corrida_aprovacoes (idempotencia_key, valor_cotado) where status = 'pendente';

create index if not exists corrida_aprovacoes_pendentes_idx
  on public.corrida_aprovacoes (solicitado_em) where status = 'pendente';

alter table public.corrida_aprovacoes enable row level security;
revoke all on public.corrida_aprovacoes from public, anon, authenticated;
grant select on public.corrida_aprovacoes to authenticated;

drop policy if exists "Gestao le as aprovacoes de corrida" on public.corrida_aprovacoes;
create policy "Gestao le as aprovacoes de corrida" on public.corrida_aprovacoes
  for select to authenticated
  using (public.has_role(auth.uid(), 'admin'::public.app_role)
      or public.has_role(auth.uid(), 'manager'::public.app_role));

comment on table public.corrida_aprovacoes is
  'E407: corrida acima do teto ou fora da Grande SP fica pendente aqui ate a Coordenacao de Logistica (manager, 2o fator) aprovar.';

create or replace function public.corrida_ja_aprovada(p_valor numeric, p_quotation_id text)
returns boolean
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  select exists (
    select 1 from public.corrida_aprovacoes a
    where a.quotation_id = p_quotation_id
      and a.valor_cotado = round(p_valor, 2)
      and a.status = 'aprovada'
  )
$$;

revoke all on function public.corrida_ja_aprovada(numeric, text) from public, anon, authenticated;
grant execute on function public.corrida_ja_aprovada(numeric, text) to service_role;

create or replace function public.corrida_criar_pendencia(
  p_idempotencia_key text,
  p_valor_cotado     numeric,
  p_teto_vigente     numeric,
  p_motivo           text,
  p_quotation_id     text default null
)
returns uuid
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_id uuid;
begin
  if coalesce(btrim(p_idempotencia_key), '') = '' then
    raise exception 'pendencia de corrida exige a chave do pedido' using errcode = '22023';
  end if;
  if p_motivo not in ('valor', 'regiao', 'valor_e_regiao') then
    raise exception 'motivo da pendencia invalido: %', p_motivo using errcode = '22023';
  end if;
  if p_valor_cotado is null or p_valor_cotado < 0 then
    raise exception 'valor cotado invalido' using errcode = '22023';
  end if;
  if p_teto_vigente is null or p_teto_vigente <= 0 then
    raise exception 'teto vigente invalido' using errcode = '22023';
  end if;

  insert into public.corrida_aprovacoes
    (idempotencia_key, valor_cotado, teto_vigente, motivo, quotation_id, solicitado_por)
  values
    (p_idempotencia_key, round(p_valor_cotado, 2), round(p_teto_vigente, 2), p_motivo, p_quotation_id, public.corrida_uid())
  on conflict do nothing;

  -- Devolve a pendencia do mesmo pedido e mesmo valor (repeticao do clique ou da recotacao).
  select id into v_id
    from public.corrida_aprovacoes
   where idempotencia_key = p_idempotencia_key
     and valor_cotado = round(p_valor_cotado, 2);
  return v_id;
end;
$$;

revoke all on function public.corrida_criar_pendencia(text, numeric, numeric, text, text) from public, anon, authenticated;
grant execute on function public.corrida_criar_pendencia(text, numeric, numeric, text, text) to service_role;

create or replace function public.corrida_aprovar(
  p_id       uuid,
  p_aprovador uuid default null
)
returns public.corrida_aprovacoes
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_linha public.corrida_aprovacoes;
begin
  if coalesce(p_aprovador, public.corrida_uid()) is null then
    raise exception 'aprovar corrida exige usuario autenticado' using errcode = '42501';
  end if;
  if not (public.has_role(coalesce(p_aprovador, public.corrida_uid()), 'admin'::public.app_role)
       or public.has_role(coalesce(p_aprovador, public.corrida_uid()), 'manager'::public.app_role)) then
    raise exception 'aprovar corrida exige papel admin ou manager' using errcode = '42501';
  end if;
  if not public.current_aal2() then
    raise exception 'aprovar corrida exige segundo fator' using errcode = '42501';
  end if;

  -- Trava a linha: dois aprovadores ao mesmo tempo decidem em fila; o segundo ve o estado novo.
  select * into v_linha from public.corrida_aprovacoes where id = p_id for update;
  if not found then
    raise exception 'pendencia nao encontrada' using errcode = 'P0002';
  end if;
  if v_linha.status <> 'pendente' then
    raise exception 'esta pendencia ja foi decidida (%)', v_linha.status using errcode = 'P0001';
  end if;

  update public.corrida_aprovacoes
     set status = 'aprovada', aprovado_por = coalesce(p_aprovador, public.corrida_uid()), aprovado_em = now()
   where id = p_id
  returning * into v_linha;
  return v_linha;
end;
$$;

revoke all on function public.corrida_aprovar(uuid, uuid) from public, anon, authenticated;
grant execute on function public.corrida_aprovar(uuid, uuid) to authenticated, service_role;

create or replace function public.corrida_recusar(
  p_id     uuid,
  p_motivo text default null,
  p_decididor uuid default null
)
returns public.corrida_aprovacoes
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_linha public.corrida_aprovacoes;
  v_quem uuid := coalesce(p_decididor, public.corrida_uid());
begin
  if v_quem is null then
    raise exception 'recusar corrida exige usuario autenticado' using errcode = '42501';
  end if;
  if not (public.has_role(v_quem, 'admin'::public.app_role)
       or public.has_role(v_quem, 'manager'::public.app_role)) then
    raise exception 'recusar corrida exige papel admin ou manager' using errcode = '42501';
  end if;
  if not public.current_aal2() then
    raise exception 'recusar corrida exige segundo fator' using errcode = '42501';
  end if;

  select * into v_linha from public.corrida_aprovacoes where id = p_id for update;
  if not found then
    raise exception 'pendencia nao encontrada' using errcode = 'P0002';
  end if;
  if v_linha.status <> 'pendente' then
    raise exception 'esta pendencia ja foi decidida (%)', v_linha.status using errcode = 'P0001';
  end if;

  update public.corrida_aprovacoes
     set status = 'recusada', recusado_por = v_quem, recusado_em = now(),
         motivo_recusa = nullif(btrim(coalesce(p_motivo, '')), '')
   where id = p_id
  returning * into v_linha;
  return v_linha;
end;
$$;

revoke all on function public.corrida_recusar(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.corrida_recusar(uuid, text, uuid) to authenticated, service_role;

-- Consome a aprovacao para a corrida nascer uma vez so. Devolve true so para a
-- primeira chamada que encontrar a pendencia aprovada; concorrente recebe false.
create or replace function public.corrida_consumir_aprovacao(p_id uuid, p_valor numeric)
returns boolean
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_achou uuid;
begin
  update public.corrida_aprovacoes
     set status = 'consumida', consumido_em = now()
   where id = p_id
     and status = 'aprovada'
     and valor_cotado = round(p_valor, 2)
  returning id into v_achou;
  return v_achou is not null;
end;
$$;

revoke all on function public.corrida_consumir_aprovacao(uuid, numeric) from public, anon, authenticated;
grant execute on function public.corrida_consumir_aprovacao(uuid, numeric) to service_role;

insert into public.corrida_grandesp (municipio_ibge, nome, lat, lng) values
  ('3503901', 'ArujÃ¡', -23.379245, -46.326297),
  ('3505708', 'Barueri', -23.512045, -46.887427),
  ('3506607', 'Biritiba Mirim', -23.569776, -46.040746),
  ('3509007', 'Caieiras', -23.364462, -46.748477),
  ('3509205', 'Cajamar', -23.356111, -46.876944),
  ('3510609', 'CarapicuÃ­ba', -23.523467, -46.840681),
  ('3513009', 'Cotia', -23.603889, -46.918889),
  ('3513504', 'CubatÃ£o', -23.884208, -46.421306),
  ('3513801', 'Diadema', -23.686643, -46.624693),
  ('3515004', 'Embu das Artes', -23.649529, -46.852850),
  ('3515103', 'Embu-GuaÃ§u', -23.853262, -46.819195),
  ('3515707', 'Ferraz de Vasconcelos', -23.564321, -46.368307),
  ('3516309', 'Francisco Morato', -23.281731, -46.744900),
  ('3516408', 'Franco da Rocha', -23.332804, -46.724446),
  ('3518305', 'Guararema', -23.413678, -46.038374),
  ('3518800', 'Guarulhos', -23.467594, -46.527770),
  ('3522208', 'Itapecerica da Serra', -23.736471, -46.864645),
  ('3522505', 'Itapevi', -23.551276, -46.959834),
  ('3523107', 'Itaquaquecetuba', -23.475449, -46.351403),
  ('3525003', 'Jandira', -23.528225, -46.902003),
  ('3526209', 'Juquitiba', -23.949581, -47.013578),
  ('3528502', 'MairiporÃ£', -23.319035, -46.587638),
  ('3529401', 'MauÃ¡', -23.665809, -46.439824),
  ('3530607', 'Mogi das Cruzes', -23.556398, -46.186893),
  ('3534401', 'Osasco', -23.532486, -46.791680),
  ('3539103', 'Pirapora do Bom Jesus', -23.397215, -47.002566),
  ('3539806', 'PoÃ¡', -23.539392, -46.343656),
  ('3543303', 'RibeirÃ£o Pires', -23.713418, -46.416093),
  ('3544103', 'Rio Grande da Serra', -23.744190, -46.392475),
  ('3545001', 'SalesÃ³polis', -23.528805, -45.846530),
  ('3546801', 'Santa Isabel', -23.294740, -46.235390),
  ('3547304', 'Santana de ParnaÃ­ba', -23.444671, -46.916772),
  ('3547809', 'Santo AndrÃ©', -23.653351, -46.527904),
  ('3552502', 'Suzano', -23.542784, -46.310839),
  ('3548708', 'SÃ£o Bernardo do Campo', -23.708035, -46.550675),
  ('3548807', 'SÃ£o Caetano do Sul', -23.619592, -46.568832),
  ('3549953', 'SÃ£o LourenÃ§o da Serra', -23.853592, -46.944059),
  ('3550308', 'SÃ£o Paulo', -23.550651, -46.633382),
  ('3552809', 'TaboÃ£o da Serra', -23.621119, -46.787512),
  ('3556453', 'Vargem Grande Paulista', -23.599338, -47.022038)
on conflict (municipio_ibge) do nothing;


-- -----------------------------------------------------------------------------
-- 4. Decisao: direto x pendente x aprovada x consumida.
--    p_stops:      paradas da cotacao Lalamove, cada uma com coordinates{lat,lng} ou {location:{lat,lng}}.
--    p_stops_metadata: coordenadas/components que a tela capturou no autocomplete
--                  ({ pickup: {city,state,lat,lng}, delivery: {...} }), usados quando a
--                  parada da cotacao nao traz coordenada.
--    O valor comparado e o da cotacao (p_valor), nunca o do navegador.
-- -----------------------------------------------------------------------------
create or replace function public.corrida_avaliar_teto(
  p_valor          numeric,
  p_idempotencia   text,
  p_quotation_id   text,
  p_stops          jsonb,
  p_stops_metadata jsonb default '{}'::jsonb,
  p_solicitante    uuid default null
)
returns table (
  status           text,
  aprovacao_id     uuid,
  motivo           text,
  motivo_descricao text,
  valor            numeric,
  teto             numeric
)
language plpgsql
volatile
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_teto      numeric;
  v_valor     numeric(12,2);
  v_dentro    boolean;
  v_motivo    text;
  v_pend      public.corrida_aprovacoes;
  v_municipios int;
begin
  if p_valor is null or p_valor <> p_valor or p_valor < 0 then
    raise exception 'valor invalido para avaliar o teto' using errcode = '22023';
  end if;
  v_valor := round(p_valor, 2);
  v_teto  := public.corrida_teto_vigente();

  select count(*) into v_municipios from public.corrida_grandesp;

  -- Regiao: cada parada precisa estar na Grande SP. Sem coordenada = nao comprova.
  -- So a coordenada da propria cotacao decide a regiao. O que o navegador mandou
  -- a parte (p_stops_metadata) nao libera corrida; parada sem coordenada = duvida.
  v_dentro := v_municipios > 0
    and p_stops is not null and jsonb_typeof(p_stops) = 'array' and jsonb_array_length(p_stops) > 0;
  if v_dentro then
    v_dentro := not exists (
      select 1 from jsonb_array_elements(p_stops) as s(value)
       where not public.corrida_ponto_na_grandesp(s.value));
  end if;

  if v_valor > v_teto and not v_dentro then
    v_motivo := 'valor_e_regiao';
  elsif v_valor > v_teto then
    v_motivo := 'valor';
  elsif not v_dentro then
    v_motivo := 'regiao';
  else
    return query select 'direto'::text, null::uuid, null::text, null::text, v_valor, v_teto;
    return;
  end if;

  -- Ja existe pendencia para este pedido e este valor?
  select * into v_pend from public.corrida_aprovacoes a
   where a.idempotencia_key = p_idempotencia and a.valor_cotado = v_valor
     and (a.status = 'pendente'
          or (a.status in ('aprovada', 'recusada')
              and coalesce(a.aprovado_em, a.recusado_em) > now() - interval '24 hours'))
   order by a.solicitado_em desc limit 1;

  if found then
    return query select
      v_pend.status::text, v_pend.id, v_pend.motivo,
      case when v_pend.status = 'recusada'
             then coalesce(v_pend.motivo_recusa, public.corrida_texto_motivo(v_pend.motivo))
           else public.corrida_texto_motivo(v_pend.motivo) end,
      v_valor, v_teto;
    return;
  end if;

  -- Nao ha pendencia: cria uma agora, de forma idempotente.
  insert into public.corrida_aprovacoes
    (idempotencia_key, valor_cotado, teto_vigente, motivo, quotation_id, solicitado_por)
  values
    (p_idempotencia, v_valor, v_teto, v_motivo, p_quotation_id, coalesce(public.corrida_uid(), p_solicitante))
  on conflict do nothing;

  select * into v_pend from public.corrida_aprovacoes a
   where a.idempotencia_key = p_idempotencia and a.valor_cotado = v_valor
     and (a.status = 'pendente'
          or (a.status in ('aprovada', 'recusada')
              and coalesce(a.aprovado_em, a.recusado_em) > now() - interval '24 hours'))
   order by a.solicitado_em desc limit 1;

  return query select v_pend.status::text, v_pend.id, v_pend.motivo,
                      public.corrida_texto_motivo(v_pend.motivo), v_valor, v_teto;
end;
$$;

revoke all on function public.corrida_avaliar_teto(numeric, text, text, jsonb, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.corrida_avaliar_teto(numeric, text, text, jsonb, jsonb, uuid) to service_role;

-- A Lalamove recusou o pedido: a aprovacao volta a valer (so se nenhum pedido foi ligado a ela).
create or replace function public.corrida_devolver_aprovacao(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  update public.corrida_aprovacoes
     set status = 'aprovada', consumido_em = null
   where id = p_id and status = 'consumida' and order_id is null;
  return found;
end;
$$;

revoke all on function public.corrida_devolver_aprovacao(uuid) from public, anon, authenticated;
grant execute on function public.corrida_devolver_aprovacao(uuid) to service_role;

-- Ponto (parada) dentro de algum municipio da Grande SP?
-- Aceita {coordinates:{lat,lng}} (formato Lalamove), {location:{lat,lng}}, {lat,lng} ou
-- {latitude,longitude}. Coordenada ausente, zero ou invalida = falso.
create or replace function public.corrida_ponto_na_grandesp(p jsonb)
returns boolean
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  with c as (
    select
      coalesce(
        nullif(p #>> '{coordinates,lat}', '')::double precision,
        nullif(p #>> '{location,lat}', '')::double precision,
        nullif(p ->> 'lat', '')::double precision,
        nullif(p ->> 'latitude', '')::double precision
      ) as la,
      coalesce(
        nullif(p #>> '{coordinates,lng}', '')::double precision,
        nullif(p #>> '{location,lng}', '')::double precision,
        nullif(p ->> 'lng', '')::double precision,
        nullif(p ->> 'longitude', '')::double precision
      ) as lo
  )
  select exists (
    select 1
      from c, public.corrida_grandesp g
     where c.la is not null and c.lo is not null
       and not (c.la = 0 and c.lo = 0)
       and abs(c.la) <= 90 and abs(c.lo) <= 180
       and (6371.0088 * 2 * asin(sqrt(
             power(sin(radians(g.lat - c.la) / 2), 2)
           + cos(radians(c.la)) * cos(radians(g.lat))
           * power(sin(radians(g.lng - c.lo) / 2), 2)
         ))) <= g.raio_km
  )
$$;

revoke all on function public.corrida_ponto_na_grandesp(jsonb) from public, anon, authenticated;
grant execute on function public.corrida_ponto_na_grandesp(jsonb) to authenticated, service_role;

create or replace function public.corrida_texto_motivo(p_motivo text)
returns text
language sql
immutable
set search_path to 'public', 'pg_temp'
as $$
  select case p_motivo
    when 'valor' then 'Valor acima do teto da corrida. Aguardando aprovacao da Coordenacao de Logistica.'
    when 'regiao' then 'Fora da Grande SP. Aguardando aprovacao da Coordenacao de Logistica.'
    when 'valor_e_regiao' then 'Valor acima do teto e fora da Grande SP. Aguardando aprovacao da Coordenacao de Logistica.'
    else 'Aguardando aprovacao da Coordenacao de Logistica.'
  end
$$;

grant execute on function public.corrida_texto_motivo(text) to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 5. Consumir a aprovacao na criacao da corrida (RPC chamada pela edge).
--    Devolve 'ok' e o id da pendencia consumida quando a corrida pode nascer;
--    'consumida' quando outra chamada ja usou a mesma aprovacao; 'nao_aprovada'
--    quando a pendencia nao esta aprovada para este valor.
-- -----------------------------------------------------------------------------
create or replace function public.corrida_consumir_aprovacao_para_criar(
  p_aprovacao_id uuid,
  p_valor        numeric
)
returns table (resultado text, aprovacao_id uuid)
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_achou uuid;
  v_status text;
begin
  select status into v_status from public.corrida_aprovacoes where id = p_aprovacao_id for update;
  if not found then
    return query select 'nao_aprovada'::text, p_aprovacao_id;
    return;
  end if;
  if v_status = 'aprovada' and (select valor_cotado from public.corrida_aprovacoes where id = p_aprovacao_id) = round(p_valor, 2) then
    update public.corrida_aprovacoes
       set status = 'consumida', consumido_em = now()
     where id = p_aprovacao_id
    returning id into v_achou;
    return query select 'ok'::text, v_achou;
    return;
  end if;
  if v_status = 'consumida' then
    return query select 'consumida'::text, p_aprovacao_id;
    return;
  end if;
  return query select 'nao_aprovada'::text, p_aprovacao_id;
end;
$$;

revoke all on function public.corrida_consumir_aprovacao_para_criar(uuid, numeric) from public, anon, authenticated;
grant execute on function public.corrida_consumir_aprovacao_para_criar(uuid, numeric) to service_role;
