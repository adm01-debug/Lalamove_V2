CREATE OR REPLACE FUNCTION public.zapp_group_jids_valid(p_jids text[])
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  SELECT COALESCE(bool_and(jid ~ '^[0-9]{10,25}[@]g[.]us$'), true)
  FROM unnest(p_jids) AS jid;
$function$
