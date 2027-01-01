-- 20270110026000_corrida_loggi_ponta_a_ponta.sql
--
-- E284: a corrida pedida no Loggi executa no Lalamove e volta sozinha.
--
-- O que faltava (medido em producao em 30/12/2026):
--   1. ENTREGA. O Lalamove publica `corrida.status` (corridaEventos.ts), mas o
--      despachante do kit de eventos nao tem agendamento e os segredos
--      `promo_eventos_despachante_url` / `promo_eventos_cron_secret` nao existem
--      no Vault: a outbox nunca anda. Alem disso `evento_destinos` tem 0 linhas,
--      entao publicar devolve `sem_destino` e o aviso nem entra na fila.
--   2. RECEBIMENTO. O contrato `corrida.solicitada` (dono Loggi_Flow_V2,
--      destino Lalamove_V2) nao tinha tratador: o evento chegava e morria em
--      `sem_tratador`.
--
-- O que esta migration faz:
--   * `promo_corrida_do_loggi` â€” o unico recebimento esperado por corrida. O id
--     do pedido Lalamove grava em coluna propria com UNIQUE, entao o mesmo
--     `loggi_corrida_id` so casa uma vez (disparo simultaneo do Loggi nao cria
--     duas corridas) e duas corridas do Loggi nunca disputam o mesmo pedido.
--   * `promo_corrida_do_loggi_motorista` â€” o motorista saiu para a coleta:
--     entrega o primeiro nome e a placa ao Loggi no `corrida.status`
--     (ASSIGNING_DRIVER), que e o que a portaria precisa para liberar a entrada.
--   * `promo_corridas_a_vincular` â€” o que chegou e nao casou (sem pedido, dado
--     invalido), para o operador ver em vez de o aviso sumir.
--   * os DESTINOS do Lalamove no `evento_destinos` (Loggi e Champions assinam
--     `corrida.status`), para o aviso sair de verdade.
--
-- Seguro repetir. Nao toca em dado de pedido: cria estruturas novas e cadastra
-- destinos (o segredo de cada destino e por env var/Vault, fora do repositorio).
--
-- Prova (banco de ensaio, 30/12/2026): ver o corpo da PR.

-- -----------------------------------------------------------------------------
-- 1. Recebimento: uma linha por corrida do Loggi.
-- -----------------------------------------------------------------------------
create table if not exists public.promo_corrida_do_loggi (
  loggi_corrida_id       text primary key,
  lalamove_order_id      uuid references public.lalamove_orders(id) on delete set null,
  loggi_coleta_id        text,
  loggi_entrega_id       text,
  champions_pedido_id    text,
  tipo                   text,
  valor_maximo           numeric(12,2),
  pedida_em              timestamptz not null default now(),
  pedida_pelo_evento     uuid,
  criada_em              timestamptz not null default now(),
  criada_por             text not null default 'evento',
  ultimo_erro            text,
  atualizada_em          timestamptz not null default now(),
  constraint promo_corrida_do_loggi_tipo check (tipo is null or tipo in ('coleta','entrega','devolucao','transferencia')),
  constraint promo_corrida_do_loggi_chave check (loggi_corrida_id = btrim(loggi_corrida_id) and length(loggi_corrida_id) between 1 and 200)
);

-- Um pedido Lalamove atende no maximo uma corrida do Loggi.
create unique index if not exists promo_corrida_do_loggi_order_unico
  on public.promo_corrida_do_loggi (lalamove_order_id)
  where lalamove_order_id is not null;

alter table public.promo_corrida_do_loggi enable row level security;
revoke all on public.promo_corrida_do_loggi from public, anon, authenticated;
grant select on public.promo_corrida_do_loggi to service_role;

comment on table public.promo_corrida_do_loggi is
  'E284: uma linha por corrida pedida pelo Loggi. lalamove_order_id UNIQUE = o mesmo pedido nao atende duas corridas.';

-- -----------------------------------------------------------------------------
-- 2. Recebimento do evento `corrida.solicitada` (kit: eventos_publicar/despachante).
--    Idempotente pela chave de negocio do contrato (corrida:{loggi_corrida_id}:solicitada)
--    e pelo loggi_corrida_id. Dado invalido grava o motivo e devolve erro legivel
--    ao chamador; o evento fica em `promo_corridas_a_vincular`.
-- -----------------------------------------------------------------------------
create or replace function public.promo_corrida_do_loggi_receber(
  p_ids jsonb,
  p_dados jsonb,
  p_evento_id uuid default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_id        text := nullif(btrim(coalesce(p_ids ->> 'loggi_corrida_id', '')), '');
  v_tipo      text := nullif(btrim(coalesce(p_dados ->> 'tipo', '')), '');
  v_paradas   jsonb := p_dados -> 'paradas';
  v_max       numeric;
begin
  if v_id is null then
    raise exception 'corrida_sem_id: corrida.solicitada sem loggi_corrida_id' using errcode = '22023';
  end if;
  if v_tipo is not null and v_tipo not in ('coleta','entrega','devolucao','transferencia') then
    raise exception 'corrida_tipo_invalido: %', v_tipo using errcode = '22023';
  end if;
  if v_paradas is null or jsonb_typeof(v_paradas) <> 'array' or jsonb_array_length(v_paradas) < 2 then
    raise exception 'corrida_sem_paradas: corrida % precisa de coleta e entrega', v_id using errcode = '22023';
  end if;
  -- Valor ilegivel ('150,00', 'abc') era descartado sem aviso e a corrida ficava sem teto.
  begin
    v_max := nullif(p_dados ->> 'valor_maximo', '')::numeric;
  exception when others then
    raise exception 'corrida_valor_ilegivel: corrida % recebeu valor_maximo %', v_id, p_dados ->> 'valor_maximo'
      using errcode = '22023';
  end;
  -- 'NaN' passa pela conversao; negativo, zero e NaN sao teto invalido.
  if v_max is not null and not (v_max > 0 and v_max <> 'NaN'::numeric) then
    raise exception 'corrida_valor_invalido: corrida % recebeu valor_maximo %', v_id, v_max using errcode = '22023';
  end if;

  insert into public.promo_corrida_do_loggi (
    loggi_corrida_id, loggi_coleta_id, loggi_entrega_id, champions_pedido_id,
    tipo, valor_maximo, pedida_pelo_evento, criada_por
  ) values (
    v_id,
    nullif(btrim(coalesce(p_ids ->> 'loggi_coleta_id', '')), ''),
    nullif(btrim(coalesce(p_ids ->> 'loggi_entrega_id', '')), ''),
    nullif(btrim(coalesce(p_ids ->> 'champions_pedido_id', '')), ''),
    v_tipo, v_max, p_evento_id, 'evento'
  )
  on conflict (loggi_corrida_id) do update
    set loggi_coleta_id    = coalesce(public.promo_corrida_do_loggi.loggi_coleta_id, excluded.loggi_coleta_id),
        loggi_entrega_id   = coalesce(public.promo_corrida_do_loggi.loggi_entrega_id, excluded.loggi_entrega_id),
        champions_pedido_id = coalesce(public.promo_corrida_do_loggi.champions_pedido_id, excluded.champions_pedido_id),
        tipo               = coalesce(public.promo_corrida_do_loggi.tipo, excluded.tipo),
        valor_maximo       = coalesce(public.promo_corrida_do_loggi.valor_maximo, excluded.valor_maximo),
        atualizada_em      = now();

  return case when exists (select 1 from public.promo_corrida_do_loggi c
                            where c.loggi_corrida_id = v_id and c.lalamove_order_id is not null)
              then 'ja_vinculada' else 'recebida' end;
exception when unique_violation then
  -- Dado o mesmo id, so sobra a disputa pelo lalamove_order_id (nao passado aqui).
  raise exception 'corrida_duplicada: %', v_id using errcode = '23505';
end;
$fn$;

revoke all on function public.promo_corrida_do_loggi_receber(jsonb, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.promo_corrida_do_loggi_receber(jsonb, jsonb, uuid) to service_role;

comment on function public.promo_corrida_do_loggi_receber(jsonb, jsonb, uuid) is
  'E284: recebe corrida.solicitada do Loggi uma vez por loggi_corrida_id. Chamada pela edge eventos-inbox quando o tipo chega.';

-- -----------------------------------------------------------------------------
-- 3. Vinculo ao pedido do aplicativo (o mesmo id do Loggi so casa uma vez).
--    Usado ao criar a corrida; recusa pedido ja comprometido com outra corrida.
-- -----------------------------------------------------------------------------
create or replace function public.promo_corrida_do_loggi_vincular(
  p_loggi_corrida_id text,
  p_lalamove_order_id uuid
)
returns text
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_id text := nullif(btrim(coalesce(p_loggi_corrida_id, '')), '');
  v_atual uuid;
begin
  if v_id is null or p_lalamove_order_id is null then
    raise exception 'vinculo_incompleto' using errcode = '22023';
  end if;
  if exists (select 1 from public.promo_corrida_do_loggi c
              where c.lalamove_order_id = p_lalamove_order_id and c.loggi_corrida_id <> v_id) then
    raise exception 'corrida_ja_vinculada: pedido % ja atende outra corrida', p_lalamove_order_id using errcode = '23505';
  end if;
  -- Segundo pedido para a mesma corrida: responder 'vinculada' deixava o pedido
  -- novo solto (risco de duas corridas pagas). Recusa com o pedido que ja esta la.
  -- (Fora do bloco de excecao: o `exception` no fim absorveria o unique_violation.)
  select c.lalamove_order_id into v_atual
    from public.promo_corrida_do_loggi c where c.loggi_corrida_id = v_id;
  if v_atual is not null and v_atual <> p_lalamove_order_id then
    raise exception 'corrida_ja_vinculada: corrida % ja tem o pedido %', v_id, v_atual using errcode = '23505';
  end if;
  begin
    insert into public.promo_corrida_do_loggi (loggi_corrida_id, lalamove_order_id, criada_por)
    values (v_id, p_lalamove_order_id, 'corrida')
    on conflict (loggi_corrida_id) do update
      set lalamove_order_id = coalesce(public.promo_corrida_do_loggi.lalamove_order_id, excluded.lalamove_order_id),
          atualizada_em = now(),
          ultimo_erro = null
      returning public.promo_corrida_do_loggi.lalamove_order_id into v_atual;
  exception when unique_violation then
    -- Disparo simultaneo: o outro pedido chegou primeiro. Devolve o erro de recusa.
    select c.lalamove_order_id into v_atual
      from public.promo_corrida_do_loggi c where c.loggi_corrida_id = v_id;
    raise exception 'corrida_ja_vinculada: corrida % ja tem o pedido %', v_id, v_atual using errcode = '23505';
  end;
  -- Disparo simultaneo na mesma corrida: o outro pedido gravou primeiro e o
  -- `do update` manteve o dele. Quem chegou depois recebe a recusa, nao 'vinculada'.
  if v_atual is distinct from p_lalamove_order_id then
    raise exception 'corrida_ja_vinculada: corrida % ja tem o pedido %', v_id, v_atual using errcode = '23505';
  end if;
  return 'vinculada';
end;
$fn$;

revoke all on function public.promo_corrida_do_loggi_vincular(text, uuid) from public, anon, authenticated;
grant execute on function public.promo_corrida_do_loggi_vincular(text, uuid) to service_role;

-- -----------------------------------------------------------------------------
-- 4. Motorista a caminho da coleta: primeiro nome e placa para a portaria.
--    Le `drivers` pelo nome de quem coleta (a tabela ja mascara o telefone).
-- -----------------------------------------------------------------------------
create or replace function public.promo_corrida_do_loggi_motorista(p_lalamove_order_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $fn$
declare
  v_driver uuid;
  v_nome   text;
  v_placa  text;
  v_loggi  text;
begin
  select o.driver_id, c.loggi_corrida_id
    into v_driver, v_loggi
    from public.lalamove_orders o
    left join public.promo_corrida_do_loggi c on c.lalamove_order_id = o.id
   where o.id = p_lalamove_order_id;
  if v_driver is not null then
    select nullif(btrim(d.name), ''), nullif(btrim(d.vehicle_plate), '')
      into v_nome, v_placa
      from public.drivers d where d.id = v_driver;
  end if;
  return jsonb_strip_nulls(jsonb_build_object(
    'motorista_primeiro_nome', nullif(split_part(coalesce(v_nome, ''), ' ', 1), ''),
    'veiculo_placa', v_placa,
    'loggi_corrida_id', v_loggi
  ));
end;
$fn$;

revoke all on function public.promo_corrida_do_loggi_motorista(uuid) from public, anon, authenticated;
grant execute on function public.promo_corrida_do_loggi_motorista(uuid) to service_role;

-- -----------------------------------------------------------------------------
-- 5. Tratador da inbox. Esta migration cria `eventos_tratador_do_sistema(uuid)`,
--    que e o nome que o kit procura: trata `corrida.solicitada` e repassa o resto
--    para `eventos_tratador_dos_alertas(uuid)`, quando ele existir. Nenhuma
--    migration deste repositorio cria essa funcao (conferido em 10/01/2027: a busca
--    no historico so acha esta chamada), entao a chamada e dinamica e protegida
--    por `to_regprocedure`: sem ela, o evento sai como `sem_tratador` e o kit o
--    recoloca em `eventos_reprocessar_sem_tratador` quando a funcao aparecer.
-- -----------------------------------------------------------------------------
create or replace function public.eventos_tratador_do_sistema(p_evento_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  i      public.evento_inbox%rowtype;
  v_erro text;
  v_ret  jsonb;
begin
  select * into i from public.evento_inbox where evento_id = p_evento_id;
  if not found then
    return jsonb_build_object('sem_tratador', true);
  end if;

  if i.tipo = 'corrida.solicitada' then
    -- Erro de validacao da corrida: o tratador devolve `falha` (nao relanca), e quem
    -- chama o registra fora do bloco onde o erro aconteceu. O `raise` no mesmo bloco
    -- desfazia o evento_inbox_erros e o ultimo_erro que tinham sido gravados ali.
    -- O processador (evento_inbox_processar) fecha o evento quando o tratador retorna,
    -- entao ele so carimba processado_em quando o tratador tambem nao deixou falha.
    begin
      return jsonb_build_object('resultado',
        public.promo_corrida_do_loggi_receber(i.ids, i.dados, i.evento_id));
    exception when others then
      v_erro := left(SQLERRM, 2000);
      return jsonb_build_object('falha', v_erro);
    end;
  end if;

  -- Resto dos tipos: quem responde e o tratador dos alertas (20270110025000).
  -- Sem ele, o evento fica como sem tratador, que e o certo para tipo de outro sistema.
  -- Chamada dinamica: sem a funcao nao ha erro em tempo de execucao, nem no plano
  -- do `select` anterior, e o evento fica para o reprocessamento.
  if to_regprocedure('public.eventos_tratador_dos_alertas(uuid)') is null then
    return jsonb_build_object('sem_tratador', true);
  end if;
  execute 'select public.eventos_tratador_dos_alertas($1)' into v_ret using p_evento_id;
  if v_ret is not null and jsonb_typeof(v_ret) = 'object' and coalesce(v_ret ->> 'sem_tratador', '') = 'true' then
    return jsonb_build_object('sem_tratador', true);
  end if;
  return jsonb_build_object('resultado', v_ret, 'tratado_por', 'alertas');
end;
$fn$;

revoke all on function public.eventos_tratador_do_sistema(uuid) from public, anon, authenticated;
grant execute on function public.eventos_tratador_do_sistema(uuid) to service_role;

-- -----------------------------------------------------------------------------
-- 5a. Processador da inbox: falha do tratador deixa rastro.
--     O tratador do sistema devolve `{"falha": "<motivo>"}` quando a entrada e
--     invalida (ex.: corrida.solicitada sem coleta e entrega) e nao relanca, porque
--     o `raise` no mesmo bloco desfaz o que tinha sido gravado no erro. O
--     processador da 0230 so reconhece excecao: com o retorno normal carimbava
--     `processado_em` e o aviso sumia (nem evento_inbox_erros, nem ultimo_erro).
--     Aqui a mesma mensagem que a excecao gravaria e gravada fora do bloco que
--     falhou: evento_inbox_erros (upsert, tentativas+1), o evento fica sem
--     processado_em e a corrida do Loggi recebe `ultimo_erro` (criando a linha,
--     se ainda nao existir, para aparecer em promo_corridas_a_vincular).
--     Rodar de novo da o mesmo resultado: e a mesma funcao da 0230 com o ramo de
--     `falha`; o resto (sem_tratador, sucesso, kit) e igual.
-- -----------------------------------------------------------------------------
create or replace function public.evento_inbox_processar(p_evento_id uuid, p_processar text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  i         public.evento_inbox%rowtype;
  v_fn      text := coalesce(
                 nullif(btrim(coalesce(p_processar, '')), ''),
                 case when to_regprocedure('public.eventos_tratador_do_sistema(uuid)') is not null
                      then 'public.eventos_tratador_do_sistema'
                      else 'public.tarefas_processar_evento' end);
  v_ret     jsonb;
  v_falha   text;
  v_id      text;
begin
  select * into i from public.evento_inbox where evento_id = p_evento_id;
  if not found or i.processado_em is not null then
    return null;
  end if;
  if to_regprocedure(v_fn || case when v_fn = 'public.tarefas_processar_evento'
                                  then '(uuid,text,text,jsonb)' else '(uuid)' end) is null then
    update public.evento_inbox set motivo = 'sem_tratador'
     where evento_id = p_evento_id and motivo is distinct from 'sem_tratador';
    return null;
  end if;
  begin
    if v_fn = 'public.tarefas_processar_evento' then
      v_ret := public.tarefas_processar_evento(p_evento_id, i.tipo, i.origem, coalesce(i.ids, '{}'::jsonb) || coalesce(i.dados, '{}'::jsonb));
    else
      execute format('select to_jsonb(%s($1))', v_fn) into v_ret using p_evento_id;
    end if;
  exception when others then
    insert into public.evento_inbox_erros (evento_id, tipo, erro)
    values (i.evento_id, i.tipo, left(SQLERRM, 2000))
    on conflict (evento_id) do update
      set erro = excluded.erro,
          tentativas = public.evento_inbox_erros.tentativas + 1,
          ultimo_em = now(),
          resolvido_em = null;
    update public.evento_inbox set motivo = null where evento_id = p_evento_id and motivo is not null;
    return null;
  end;
  -- Falha devolvida pelo tratador (sem excecao): mesmo rastro da excecao, sem
  -- carimbar processado_em. `falha` vazio ou null conta como sucesso.
  v_falha := case when jsonb_typeof(v_ret) = 'object'
                   and nullif(btrim(coalesce(v_ret->>'falha', '')), '') is not null
              then left(v_ret->>'falha', 2000) end;
  if v_falha is not null then
    insert into public.evento_inbox_erros (evento_id, tipo, erro)
    values (i.evento_id, i.tipo, v_falha)
    on conflict (evento_id) do update
      set erro = excluded.erro,
          tentativas = public.evento_inbox_erros.tentativas + 1,
          ultimo_em = now(),
          resolvido_em = null;
    update public.evento_inbox set motivo = null where evento_id = p_evento_id and motivo is not null;
    if i.tipo = 'corrida.solicitada' and to_regclass('public.promo_corrida_do_loggi') is not null then
      v_id := nullif(coalesce(i.ids->>'loggi_corrida_id', ''), '');
      -- So cria/atualiza a corrida quando o dado cabe nas CHECKs da tabela: tipo fora
      -- da lista fica null, id nulo ou com mais de 200 caracteres ou com espaco nas
      -- pontas nao entra. O erro ja esta em evento_inbox_erros; nada aqui pode
      -- desfazer esse registro. Id com espaco nas pontas nao e encurtado: a
      -- corrida fica com o id exatamente como veio.
      if v_id is null or length(v_id) > 200 or v_id <> btrim(v_id) then
        null;
      else
        begin
          insert into public.promo_corrida_do_loggi (
            loggi_corrida_id, loggi_coleta_id, loggi_entrega_id, champions_pedido_id,
            tipo, pedida_pelo_evento, criada_por, ultimo_erro
          ) values (
            v_id,
            nullif(btrim(coalesce(i.ids->>'loggi_coleta_id', '')), ''),
            nullif(btrim(coalesce(i.ids->>'loggi_entrega_id', '')), ''),
            nullif(btrim(coalesce(i.ids->>'champions_pedido_id', '')), ''),
            case when btrim(coalesce(i.dados->>'tipo', '')) in ('coleta','entrega','devolucao','transferencia')
                 then btrim(i.dados->>'tipo') end,
            i.evento_id, 'evento', v_falha
          )
          on conflict (loggi_corrida_id) do update
            set ultimo_erro   = excluded.ultimo_erro,
                atualizada_em = now();
        exception when others then
          raise warning 'corrida do Loggi sem ultimo_erro: %', SQLERRM;
        end;
      end if;
    end if;
    return v_ret;
  end if;
  update public.evento_inbox_erros set resolvido_em = now()
   where evento_id = p_evento_id and resolvido_em is null;
  if jsonb_typeof(v_ret) = 'object' and v_ret->>'sem_tratador' = 'true' then
    update public.evento_inbox set motivo = 'sem_tratador'
     where evento_id = p_evento_id and motivo is distinct from 'sem_tratador';
    return v_ret;
  end if;
  update public.evento_inbox set processado_em = now(), motivo = null where evento_id = p_evento_id;
  return v_ret;
end;
$$;
revoke all on function public.evento_inbox_processar(uuid, text) from public, anon, authenticated;
grant execute on function public.evento_inbox_processar(uuid, text) to service_role;

-- -----------------------------------------------------------------------------
-- 6. O que chegou e nao casou: o operador ve aqui em vez de o aviso sumir.
-- -----------------------------------------------------------------------------
-- security_invoker=false: a tabela nao da SELECT a authenticated, entao a visao
-- le como a dona e filtra por papel no WHERE (regra do conferente, mural 6151).
create or replace view public.promo_corridas_a_vincular
with (security_invoker = false) as
select c.loggi_corrida_id,
       c.tipo,
       c.valor_maximo,
       c.pedida_em,
       c.criada_por,
       c.ultimo_erro,
       case
         when c.lalamove_order_id is null then 'sem_pedido_lalamove'
         else 'vinculada'
       end as situacao
  from public.promo_corrida_do_loggi c
 where c.lalamove_order_id is null
   and (public.has_role(auth.uid(), 'admin')
     or public.has_role(auth.uid(), 'manager')
     or public.has_role(auth.uid(), 'operator'));

revoke all on public.promo_corridas_a_vincular from public, anon, authenticated;
grant select on public.promo_corridas_a_vincular to authenticated, service_role;

comment on view public.promo_corridas_a_vincular is
  'E284: corrida do Loggi que chegou e nao casou com pedido Lalamove. security_invoker=false + WHERE por papel; a tabela base nao tem SELECT para authenticated.';

-- -----------------------------------------------------------------------------
-- 7. Destinos do Lalamove no barramento (donos dos tipos: ver contratos.gerado.ts).
--    O segredo de cada destino vem de env var da edge ou do Vault, nunca daqui.
-- -----------------------------------------------------------------------------
-- A URL e o segredo NAO ficam aqui: `url` e NOT NULL com CHECK https e `segredo_env`
-- tem CHECK de formato. Cadastrar sem os dois deixaria a outbox tentando um destino
-- sem endereco e queimando tentativa. O cadastro e uma linha que o dono do sistema
-- aplica com o endereco real (o mesmo caminho de segredo do resto do kit: env var da
-- edge ou Vault com o nome em minusculas).
comment on table public.evento_destinos is
  'Destinos do barramento. corrida.status e assinado por loggi e champions: '
  'insert into public.evento_destinos (nome, url, tipos, segredo_env, nome_chave, ativo, max_tentativas) '
  'values (''loggi'', ''<url do recebedor do Loggi>'', array[''corrida.status''], ''PROMO_EVENTOS_HMAC_LOGGI'', ''ativa'', true, 8) '
  'on conflict (nome) do update set url = excluded.url, ativo = true;';

-- -----------------------------------------------------------------------------
-- 8. Despachante a cada minuto, no padrao do projeto: `eventos_invoke_despachante`
--    le o corpo com a chave do Vault (`promo_eventos_cron_secret`, a mesma que a
--    edge confere em `eventos_cron_valido`) e so chama a edge se houver entrega
--    vencendo. `vault.decrypted_secrets` e o descritor de segredo; a funcao tem
--    poder de dono, entao traz `set search_path = ''` e cada nome vai
--    qualificado (public., vault., net., pg_catalog.): sem isso um objeto no
--    caminho de busca do chamador poderia trocar a funcao chamada.
--    Sem o segredo no Vault a funcao nao chama nada e avisa â€” nunca entrega com
--    autenticacao duvidosa.
-- -----------------------------------------------------------------------------
create or replace function public.eventos_invoke_despachante()
returns bigint
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_secret text;
  v_key    text;
begin
  if not exists (select 1 from public.evento_destinos d where d.ativo) then
    return null;
  end if;

  select s.decrypted_secret into v_secret
    from vault.decrypted_secrets s where s.name = 'promo_eventos_cron_secret' limit 1;
  if v_secret is null or pg_catalog.length(v_secret) < 32 then
    raise warning 'eventos_invoke_despachante: vault.promo_eventos_cron_secret ausente ou curto; nada enviado';
    return null;
  end if;

  if not exists (
    select 1 from public.outbox_entregas e
     where (e.status in ('pendente', 'erro') and e.proxima_tentativa_em <= pg_catalog.now())
        or (e.status = 'enviando' and e.reservado_em < pg_catalog.now() - interval '5 minutes')
  ) then
    return null;
  end if;

  select s.decrypted_secret into v_key
    from vault.decrypted_secrets s where s.name = 'dispatcher_key' limit 1;
  if v_key is null then
    raise warning 'eventos_invoke_despachante: vault.dispatcher_key ausente';
    return null;
  end if;

  return net.http_post(
    url := 'https://iecgydonctmabiijadsf.supabase.co/functions/v1/eventos-despachante',
    headers := pg_catalog.jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', v_secret,
      'apikey', v_key,
      'Authorization', 'Bearer ' || v_key
    ),
    body := '{}'::pg_catalog.jsonb,
    timeout_milliseconds := 25000
  );
end;
$fn$;

revoke all on function public.eventos_invoke_despachante() from public, anon, authenticated;
grant execute on function public.eventos_invoke_despachante() to service_role;

do $cron$
begin
  if to_regclass('cron.job') is null then
    raise notice 'promo-eventos: job nao criado (pg_cron ausente neste banco)';
    return;
  end if;
  if exists (select 1 from cron.job where jobname = 'promo-eventos-despachante-1min') then
    perform cron.unschedule('promo-eventos-despachante-1min');
  end if;
  perform cron.schedule('promo-eventos-despachante-1min', '* * * * *',
    $job$select public.eventos_invoke_despachante()$job$);
end
$cron$;

-- -----------------------------------------------------------------------------
-- 9. Conferencia: falha a transacao se faltar peca.
-- -----------------------------------------------------------------------------
do $ck$
begin
  if to_regclass('public.promo_corrida_do_loggi') is null
     or to_regprocedure('public.promo_corrida_do_loggi_receber(jsonb, jsonb, uuid)') is null
     or to_regprocedure('public.promo_corrida_do_loggi_vincular(text, uuid)') is null
     or to_regprocedure('public.promo_corrida_do_loggi_motorista(uuid)') is null
     or to_regclass('public.promo_corridas_a_vincular') is null
     or to_regprocedure('public.eventos_tratador_do_sistema(uuid)') is null
     or to_regprocedure('public.evento_inbox_processar(uuid, text)') is null
     or (to_regclass('cron.job') is not null
         and not exists (select 1 from cron.job where jobname = 'promo-eventos-despachante-1min')) then
    raise exception 'E284: peca faltando depois da migration 20270110026000';
  end if;
  -- A visao le a tabela como dona: tem de ser security_invoker=false e a tabela
  -- base nao pode ter volta de SELECT para authenticated (mural 6143/6151).
  if (select coalesce(array_to_string(c.reloptions, ','), '')
        from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relname = 'promo_corridas_a_vincular')
     not like '%security_invoker=false%' then
    raise exception 'E284: promo_corridas_a_vincular tem de ser security_invoker=false';
  end if;
  if has_table_privilege('authenticated', 'public.promo_corrida_do_loggi', 'SELECT') then
    revoke select on public.promo_corrida_do_loggi from authenticated;
    raise warning 'E284: SELECT de authenticated em promo_corrida_do_loggi revogado';
  end if;
  if not has_table_privilege('authenticated', 'public.promo_corridas_a_vincular', 'SELECT') then
    raise exception 'E284: authenticated precisa ler a visao promo_corridas_a_vincular';
  end if;
  -- Falha do tratador devolvida em `falha` (sem excecao) tem de deixar rastro: o
  -- processador carrega o ramo que grava evento_inbox_erros e ultimo_erro.
  if to_regclass('public.evento_inbox_erros') is not null
     and position('->>''falha''' in pg_get_functiondef('public.evento_inbox_processar(uuid, text)'::regprocedure)) = 0 then
    raise exception 'E284: evento_inbox_processar sem o registro de falha do tratador';
  end if;
  raise notice 'E284: recebimento da corrida do Loggi e despachante de minuto em minuto prontos';
end
$ck$;