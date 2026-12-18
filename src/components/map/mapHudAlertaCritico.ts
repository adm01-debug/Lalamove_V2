import type { TrackingData } from './hooks/useTrackingData';

export const TIPO_ALERTA_MANUAL = 'OPERATOR_ATTENTION' as const;

export interface AlertaManualDoHud {
  type: typeof TIPO_ALERTA_MANUAL;
  severity: 'CRITICAL';
  title: string;
  message: string;
  metadata: {
    origem: 'MapHUD';
    motivo: string | null;
    disparado_em: string;
    lat: number;
    lng: number;
  };
}

export function montarAlertaManual(
  tracking: Pick<TrackingData, 'driver' | 'order' | 'current_latitude' | 'current_longitude'>,
  motivo: string,
  agora: Date = new Date(),
): AlertaManualDoHud {
  const motorista = tracking.driver?.name || 'Motorista';
  const pedido = tracking.order?.internal_order_id || tracking.order?.lalamove_id || 'sem pedido';
  const texto = motivo.trim();
  return {
    type: TIPO_ALERTA_MANUAL,
    severity: 'CRITICAL',
    title: `Alerta crítico disparado pelo operador — ${pedido}`,
    message: texto
      ? `${motorista} (${pedido}): ${texto}`
      : `${motorista} (${pedido}): alerta crítico disparado manualmente pelo painel.`,
    metadata: {
      origem: 'MapHUD',
      motivo: texto || null,
      disparado_em: agora.toISOString(),
      lat: tracking.current_latitude,
      lng: tracking.current_longitude,
    },
  };
}
