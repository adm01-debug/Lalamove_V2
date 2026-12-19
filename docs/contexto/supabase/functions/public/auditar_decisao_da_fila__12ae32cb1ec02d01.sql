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
$function$
