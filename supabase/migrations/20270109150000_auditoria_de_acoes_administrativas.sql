-- AR-2: duas acoes sensiveis nao deixavam rastro em `public.audit_log`.
--
-- 1. `admin_assign_user_role` gravava so `user_roles.assigned_by`. Dar papel de
--    admin a alguem e a acao de maior alcance do sistema e nao aparecia em
--    auditoria nenhuma; `admin_revoke_user_role` ja gravava `revoke_role`, entao
--    a auditoria ficava assimetrica — dava para ver quem perdeu acesso, nunca
--    quem ganhou.
-- 2. A decisao da fila de aprovacao e um UPDATE direto do navegador
--    (`Managers can update approvals`). Quem liberou um motorista, quando e com
--    que nota nao ficava registrado em lugar nenhum: `reviewed_by` e
--    sobrescrevivel pelo proprio cliente.
--
-- Reverter:
--   DROP TRIGGER IF EXISTS trg_auditar_decisao_da_fila ON public.driver_approval_queue;
--   DROP FUNCTION IF EXISTS public.auditar_decisao_da_fila();
--   e recriar admin_assign_user_role sem o bloco de audit_log (versao em
--   20261203190000_user_roles_gestao_com_mfa.sql).

-- ---------------------------------------------------------------------------
-- 1) quem deu papel a quem
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_assign_user_role(
  p_user_id uuid,
  p_role app_role,
  p_notes text DEFAULT NULL,
  p_expires_at timestamptz DEFAULT NULL,
  p_email text DEFAULT NULL
)
RETURNS public.user_roles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth'
AS $function$
declare
  v_row public.user_roles;
  v_user_id uuid := p_user_id;
begin
  if not (public.has_role(auth.uid(), 'admin') and public.current_aal2()) then
    raise exception 'gestao de papeis exige admin com MFA validada (aal2)'
      using errcode = '42501';
  end if;

  if v_user_id is null and p_email is not null then
    select id into v_user_id from auth.users where lower(email) = lower(trim(p_email));
  end if;

  if v_user_id is null then
    raise exception 'usuario nao encontrado: informe uuid ou e-mail cadastrado'
      using errcode = '22023';
  end if;

  insert into public.user_roles as ur (user_id, role, is_active, notes, expires_at, assigned_by)
  values (v_user_id, p_role, true, p_notes, p_expires_at, auth.uid())
  on conflict (user_id, role) do update
     set is_active = true,
         notes = coalesce(excluded.notes, ur.notes),
         expires_at = excluded.expires_at,
         assigned_by = auth.uid()
  returning * into v_row;

  -- AR-2: mesmo padrao e mesma tolerancia do revoke.
  begin
    insert into public.audit_log (user_id, action, resource_type, resource_id, changes)
    values (auth.uid(), 'assign_role', 'user_roles', v_row.id,
            jsonb_build_object('user_id', v_user_id, 'role', p_role,
                               'expires_at', p_expires_at, 'notes', p_notes));
  exception when undefined_table or undefined_column then
    null;
  end;

  return v_row;
end;
$function$;

-- ---------------------------------------------------------------------------
-- 2) decisao da fila de aprovacao
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.auditar_decisao_da_fila()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
begin
  -- so decisao (sai de PENDING); editar nota de uma linha ja decidida nao reescreve a auditoria
  if OLD.status = 'PENDING' and NEW.status <> 'PENDING' then
    begin
      insert into public.audit_log (user_id, action, resource_type, resource_id, changes)
      values (auth.uid(),
              'driver_approval_decision',
              'driver_approval_queue',
              NEW.id,
              jsonb_build_object(
                'driver_id', NEW.driver_id,
                'order_id',  NEW.order_id,
                'decisao',   NEW.status,
                'risk_score', NEW.risk_score,
                'reviewed_by', NEW.reviewed_by,
                'notes',     NEW.decision_notes
              ));
    exception when undefined_table or undefined_column then
      null;
    end;
  end if;
  return NEW;
end;
$function$;

DROP TRIGGER IF EXISTS trg_auditar_decisao_da_fila ON public.driver_approval_queue;

CREATE TRIGGER trg_auditar_decisao_da_fila
  AFTER UPDATE OF status ON public.driver_approval_queue
  FOR EACH ROW
  EXECUTE FUNCTION public.auditar_decisao_da_fila();

COMMENT ON FUNCTION public.auditar_decisao_da_fila() IS
  'AR-2: grava em audit_log cada decisao (saida de PENDING) da fila de aprovacao de motorista.';

-- Least privilege (guarda check-migrations-least-privilege.mjs): CREATE OR
-- REPLACE preserva os grants, mas o default privilegios do Supabase entrega
-- EXECUTE direto a `anon` — foi assim que 10 funcoes SECURITY DEFINER ficaram
-- chamaveis pela chave publica do bundle. O arquivo precisa fechar o grant.
REVOKE ALL ON FUNCTION public.admin_assign_user_role(p_user_id uuid, p_role public.app_role, p_notes text, p_expires_at timestamptz, p_email text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_assign_user_role(p_user_id uuid, p_role public.app_role, p_notes text, p_expires_at timestamptz, p_email text) TO authenticated, service_role;

-- Trigger function: o Postgres nao permite chamar fora de um trigger, mas o
-- REVOKE deixa o privilegio explicito.
REVOKE ALL ON FUNCTION public.auditar_decisao_da_fila() FROM PUBLIC, anon;
