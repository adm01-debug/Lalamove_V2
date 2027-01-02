-- Desfaz a 20270110180000: as seis tabelas voltam a apagar sem copia.
-- Nao apaga dado: registros_arquivados e o que esta nele ficam como estao.
begin;

do $volta$
declare
  v_tabela text;
begin
  foreach v_tabela in array array[
    'blocked_ips', 'ip_whitelist', 'login_attempts', 'mfa_sessions', 'new_device_alerts', 'user_devices']
  loop
    execute format('drop trigger if exists arquiva_exclusao on public.%I', v_tabela);
    execute format('drop trigger if exists arquiva_esvaziamento on public.%I', v_tabela);
  end loop;
end
$volta$;

drop function if exists public.arquivar_exclusao();

commit;
