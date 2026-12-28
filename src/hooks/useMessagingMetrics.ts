/**
 * Etapa 140 do plano de mensageria: metricas reais do piloto.
 *
 * Le o ledger (`notification_messages`) e os avisos ao operador (`alerts` com
 * `metadata.source = 'inbound_reply'`) do periodo e calcula:
 * % entregue, tempo ate entregue, % fallback SMS, % de motorista que confirmou
 * e tempo de resposta do operador ao que o motorista pediu.
 *
 * O calculo e uma funcao pura para poder ser testado sem rede.
 */
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/** Quantos registros o painel le do periodo. Volume do piloto cabe com folga. */
export const LIMITE_DE_METRICAS = 5000;

/** Status que significam "a mensagem saiu do sistema" (nao conta fila nem bloqueio). */
const STATUS_TERMINAIS = ['sent', 'delivered', 'read', 'failed', 'uncertain', 'expired'];

/** Acima disso a entrega e considerada outlier (relogio do provedor, reenvio tardio). */
const OUTLIER_DE_ENTREGA_MS = 72 * 60 * 60 * 1000;

export interface MensagemParaMetrica {
  direction: string;
  status: string;
  channel: string;
  event: string;
  driver_id: string | null;
  sent_at: string | null;
  delivered_at: string | null;
  created_at: string;
  fallback_of: string | null;
}

export interface BadgeParaMetrica {
  created_at: string;
  acknowledged_at: string | null;
}

export interface MetricasEntrega {
  /** Mensagens de saida no periodo. */
  mensagensDeSaida: number;
  /** Saidas que chegaram ao provedor (base do % entregue). */
  tentativas: number;
  entregues: number;
  /** `null` quando nao houve tentativa no periodo. */
  percentualEntregue: number | null;
  /** `null` quando nada foi entregue ainda. */
  tempoAteEntregaMin: number | null;
  fallbackSms: number;
  percentualFallback: number | null;
  motoristasAvisados: number;
  motoristasConfirmaram: number;
  percentualConfirmou: number | null;
  /** Avisos ao operador gerados por resposta do motorista. */
  badges: number;
  badgesReconhecidos: number;
  tempoRespostaOperadorMin: number | null;
  /** O periodo ultrapassou `LIMITE_DE_METRICAS`: os numeros sao parciais. */
  truncado: boolean;
}

function minutosEntre(inicio: string | null, fim: string | null, limiteMs?: number): number | null {
  if (!inicio || !fim) return null;
  const a = Date.parse(inicio);
  const b = Date.parse(fim);
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  const diff = b - a;
  if (diff < 0) return null;
  if (limiteMs !== undefined && diff > limiteMs) return null;
  return diff / 60000;
}

function media(valores: number[]): number | null {
  if (valores.length === 0) return null;
  return valores.reduce((acc, v) => acc + v, 0) / valores.length;
}

function percentual(parte: number, total: number): number | null {
  if (total <= 0) return null;
  return Math.round((parte / total) * 1000) / 10;
}

export function calcularMetricas({
  mensagens,
  badges,
  truncado = false,
}: {
  mensagens: MensagemParaMetrica[];
  badges: BadgeParaMetrica[];
  truncado?: boolean;
}): MetricasEntrega {
  const saida = mensagens.filter((m) => m.direction === 'outbound');
  const tentativas = saida.filter((m) => STATUS_TERMINAIS.includes(m.status));
  const entregues = tentativas.filter((m) => m.status === 'delivered' || m.status === 'read');

  const tempos = entregues
    .map((m) => minutosEntre(m.sent_at, m.delivered_at, OUTLIER_DE_ENTREGA_MS))
    .filter((v): v is number => v !== null);

  const fallbackSms = saida.filter((m) => m.channel === 'sms' && m.fallback_of !== null);

  const avisados = new Set(saida.map((m) => m.driver_id).filter((id): id is string => Boolean(id)));
  const confirmaram = new Set(
    mensagens
      .filter((m) => m.direction === 'inbound' && m.event === 'DRIVER_CONFIRMED')
      .map((m) => m.driver_id)
      .filter((id): id is string => Boolean(id)),
  );

  const reconhecidos = badges.filter((b) => b.acknowledged_at !== null);
  const respostas = reconhecidos
    .map((b) => minutosEntre(b.created_at, b.acknowledged_at))
    .filter((v): v is number => v !== null);

  return {
    mensagensDeSaida: saida.length,
    tentativas: tentativas.length,
    entregues: entregues.length,
    percentualEntregue: percentual(entregues.length, tentativas.length),
    tempoAteEntregaMin: media(tempos),
    fallbackSms: fallbackSms.length,
    percentualFallback: percentual(fallbackSms.length, saida.length),
    motoristasAvisados: avisados.size,
    motoristasConfirmaram: confirmaram.size,
    percentualConfirmou: percentual(confirmaram.size, avisados.size),
    badges: badges.length,
    badgesReconhecidos: reconhecidos.length,
    tempoRespostaOperadorMin: media(respostas),
    truncado,
  };
}

export function useMessagingMetrics(dias = 30) {
  return useQuery({
    queryKey: ['messaging', 'metricas', dias],
    queryFn: async (): Promise<MetricasEntrega> => {
      const desde = new Date(Date.now() - dias * 24 * 60 * 60 * 1000).toISOString();

      const [mensagens, badges] = await Promise.all([
        supabase
          .from('notification_messages_operator_view')
          .select('direction,status,channel,event,driver_id,sent_at,delivered_at,created_at,fallback_of')
          .gte('created_at', desde)
          .order('created_at', { ascending: false })
          .limit(LIMITE_DE_METRICAS),
        supabase
          .from('alerts')
          .select('created_at,acknowledged_at')
          .contains('metadata', { source: 'inbound_reply' })
          .gte('created_at', desde)
          .limit(LIMITE_DE_METRICAS),
      ]);

      if (mensagens.error) throw mensagens.error;
      if (badges.error) throw badges.error;

      return calcularMetricas({
        mensagens: (mensagens.data ?? []) as MensagemParaMetrica[],
        badges: (badges.data ?? []) as BadgeParaMetrica[],
        truncado: (mensagens.data?.length ?? 0) >= LIMITE_DE_METRICAS,
      });
    },
    staleTime: 60_000,
  });
}
