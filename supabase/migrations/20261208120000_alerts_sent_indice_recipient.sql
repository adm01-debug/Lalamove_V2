-- Etapa 221: o teto de 6 mensagens/10 min por motorista lia `alerts_sent` sem
-- filtro por destinatario nem limite — a cada envio varria a janela inteira e,
-- passando do teto de linhas do PostgREST, os envios do proprio motorista
-- podiam ficar fora da pagina lida (o teto subcontava).
--
-- `recipient` passa a ser gravado normalizado (E.164, ex.: +5541999998888) pela
-- edge send-notification, e a consulta filtra direto no banco. O indice abaixo
-- torna a leitura O(1) no volume da janela.

-- Normaliza o que ja esta gravado, no que for convertivel.
UPDATE public.alerts_sent
SET recipient = regexp_replace(recipient, '\D', '', 'g')
WHERE recipient IS NOT NULL
  AND recipient ~ '\D';

CREATE INDEX IF NOT EXISTS idx_alerts_sent_recipient_sent_at
  ON public.alerts_sent (recipient, sent_at DESC);