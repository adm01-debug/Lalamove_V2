-- Etapa 115 do plano de mensageria: quando o motorista escreve algo que o robo
-- nao entende ("Preciso falar com alguem"), o efeito `operator_badge` do
-- inbound nao tinha tipo de alerta e caia em `badge_no_inbox` — a mensagem
-- ficava na conversa do pedido, sem avisar ninguem. O tipo abaixo e o que o
-- `BADGE_ALERT_TYPES` de `zapp-callback/inbound-exec.ts` passa a gravar.
--
-- Arquivo so com `ADD VALUE`: no Postgres o valor novo do enum nao pode ser
-- usado na mesma transacao que o cria (o insert do alerta roda em request
-- separado, entao nao ha problema). Mesmo padrao de
-- `20261122130000_geo_alert_types.sql`.

ALTER TYPE public.alert_type ADD VALUE IF NOT EXISTS 'OPERATOR_ATTENTION';
