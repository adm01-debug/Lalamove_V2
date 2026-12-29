import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";
import { bearingDeg, replaySteps, type ReplayFixture } from "./replay.ts";
import {
  buildErrorBody,
  errorCodeForStatus,
  errorResponse,
  parseJsonBody,
  resolveContractVersion,
  jsonResponse,
  validateContract,
} from "../_shared/contract.ts";
import { getSchema } from "../_shared/schemas.ts";
import { trackContractUsage } from "../_shared/telemetry.ts";
import { TIMEOUT_CURTO_MS } from "../_shared/httpTimeout.ts";

import { corsFor } from "../_shared/cors.ts";
import { isServiceKeyToken } from "../_shared/serviceKey.ts";
import { contractSchemaResponse } from "../_shared/describe.ts";

// Decodifica o JWT (verify_jwt=true já validou a assinatura) para checar role.
// Sem isso, qualquer usuário autenticado (ex: requiredRole="viewer" na rota /map)
// conseguia disparar esta função, que usa service_role e grava em active_tracking/
// tracking_events reais, alimentando check-driver-alerts -> WhatsApp real ao fornecedor.
function getCaller(req: Request): { uid: string | null; isServiceRole: boolean } {
  try {
    const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
    if (isServiceKeyToken(token)) return { uid: null, isServiceRole: true };
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (payload.role === 'service_role') return { uid: null, isServiceRole: true };
    return { uid: payload.sub ?? null, isServiceRole: false };
  } catch {
    return { uid: null, isServiceRole: false };
  }
}

/**
 * Toda falha sai no envelope unico do contrato (code/message/fields), igual ao
 * 422 da validacao: antes cada status daqui saia como `{ error: "texto" }`.
 * `extra` existe para os campos planos que o front ja le fora do envelope
 * (ex.: `code: 'SIMULATION_DISABLED'` em LiveMapPage.tsx) — removê-los
 * trocaria a mensagem de ambiente pela de permissão na tela.
 */
function erro(
  req: Request,
  message: string,
  status: number,
  extra: Record<string, unknown> = {},
): Response {
  const version = resolveContractVersion(req);
  return jsonResponse(
    { ...buildErrorBody(errorCodeForStatus(status), message, [], version), ...extra },
    status,
    { ...corsFor(req), 'Content-Type': 'application/json' },
    version,
  );
}

serve(async (req) => {
  const contractRes = contractSchemaResponse(req, "simulate-driver-movement");
  if (contractRes) return contractRes;
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsFor(req) });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Etapa 53 do PLANO_MAPBOX_100_ETAPAS: `replay:true` percorre a fixture
    // `route_curitiba.json` ponto a ponto (deterministico) em vez de sortear
    // o deslocamento — e o unico jeito de o trajeto passar por um caminho
    // conhecido e os eventos geo serem conferiveis.
    // Contrato de entrada (422 no formato único + versão v1/v2): `replay:true`
    // sem `fixture` agora falha na validação, não no meio do laço.
    const contractVersion = resolveContractVersion(req);
    trackContractUsage("simulate-driver-movement", contractVersion);
    const parsedBody = await parseJsonBody(req, contractVersion);
    if (!parsedBody.ok) return errorResponse(parsedBody, corsFor(req));
    const contract = validateContract(
      getSchema("simulate-driver-movement", contractVersion),
      parsedBody.value,
      contractVersion,
    );
    if (!contract.ok) return errorResponse(contract, corsFor(req));
    const body = contract.data as {
      replay?: boolean;
      fixture?: ReplayFixture;
      cursor?: number;
      steps?: number;
    };

    // docs/agentes/regras-dominio.md: "simulate-driver-movement ... existe só para
    // dev ... Nunca rode contra produção". Checagem de role (admin/manager) não
    // basta: grava rastreamento falso em active_tracking/tracking_events reais e
    // aciona check-driver-alerts -> WhatsApp real ao fornecedor mesmo para admin.
    const isDev = Deno.env.get('ENVIRONMENT') === 'development' || supabaseUrl.includes('localhost');
    if (!isDev) {
      // `code` separa "recurso desligado por ambiente" de "sem permissão" — os dois
      // são 403 e o app precisa mostrar mensagens diferentes (item B-041).
      return erro(req, 'Simulação disponível apenas em ambiente de desenvolvimento', 403, { code: 'SIMULATION_DISABLED' });
    }

    const { uid, isServiceRole } = getCaller(req);
    if (!isServiceRole) {
      if (!uid) {
        return erro(req, 'Unauthorized', 401);
      }
      // has_role() (migration 20260712210653) exige auth.uid() = _user_id, que é
      // null com o client service_role — a RPC sempre voltaria false e bloquearia
      // até admin/manager legítimos. Com service_role (bypassa RLS), consultamos
      // user_roles direto, replicando a mesma condição de has_role sem o auth.uid().
      const { data: roles, error: rolesError } = await supabase
        .from('user_roles')
        .select('role, is_active, expires_at')
        .eq('user_id', uid)
        .in('role', ['admin', 'manager']);
      if (rolesError) {
        return erro(req, 'Internal server error', 500);
      }
      const now = Date.now();
      const hasAccess = (roles ?? []).some((r) => r.is_active === true && (!r.expires_at || new Date(r.expires_at).getTime() > now));
      if (!hasAccess) {
        return erro(req, 'Forbidden: requires admin or manager role', 403);
      }
    }

    console.log('Starting driver movement simulation...');

    // Fetch all active tracking records with order details
    const { data: trackingData, error: trackingError } = await supabase
      .from('active_tracking')
      .select(`
        *,
        order:lalamove_orders(
          delivery_latitude,
          delivery_longitude,
          pickup_latitude,
          pickup_longitude
        )
      `);

    if (trackingError) {
      console.error('Error fetching tracking data:', trackingError);
      throw trackingError;
    }

    console.log(`Found ${trackingData?.length || 0} active deliveries to simulate`);

    const updates = [];

    // Cursor do replay por tracking: cada chamada avanca `steps` pontos da
    // fixture. Guardado em memoria porque a funcao e stateless entre invocacoes;
    // quem quiser continuar manda `cursor` no corpo.
    const replayFixture: ReplayFixture | null = body.replay
      ? (body.fixture ?? null)
      : null;
    if (body.replay && !replayFixture) {
      return erro(req, 'replay:true exige `fixture` no corpo (route_curitiba.json)', 400);
    }
    let replayCursor = body.cursor ?? 0;
    const replayBatch = body.steps ?? 1;
    const replayStep = replayFixture
      ? replaySteps(replayFixture, replayCursor, replayBatch)[0] ?? null
      : null;

    for (const tracking of trackingData || []) {
      const order = tracking.order;
      if (!order?.delivery_latitude || !order?.delivery_longitude) {
        console.log(`Skipping tracking ${tracking.id} - no delivery coordinates`);
        continue;
      }

      // Replay deterministico: posicao/heading/ETA vem da fixture, nao de sorteio.
      if (replayStep) {
        updates.push({
          id: tracking.id,
          current_latitude: replayStep.lat,
          current_longitude: replayStep.lng,
          heading: replayStep.heading,
          speed: replayStep.speed_kmh,
          eta_minutes: replayStep.eta_minutes,
          is_stopped: replayStep.is_stopped,
          stopped_since: replayStep.is_stopped ? new Date().toISOString() : null,
          is_on_route: true,
          last_updated: new Date().toISOString(),
        });
        console.log(`Replay driver ${tracking.driver_id}: seq ${replayStep.seq} -> ${replayStep.lat.toFixed(5)},${replayStep.lng.toFixed(5)}`);
        continue;
      }

      const currentLat = Number(tracking.current_latitude);
      const currentLng = Number(tracking.current_longitude);
      const deliveryLat = Number(order.delivery_latitude);
      const deliveryLng = Number(order.delivery_longitude);

      // Calculate distance to delivery
      const latDiff = deliveryLat - currentLat;
      const lngDiff = deliveryLng - currentLng;
      const distance = Math.sqrt(latDiff * latDiff + lngDiff * lngDiff);

      // If very close to delivery, don't move
      if (distance < 0.0005) {
        console.log(`Driver ${tracking.driver_id} arrived at destination`);
        continue;
      }

      // Simulate movement - move 5-15% towards destination with some randomness
      const movePercent = 0.05 + Math.random() * 0.1;
      const randomOffset = () => (Math.random() - 0.5) * 0.0005; // Small random deviation

      let newLat = currentLat + (latDiff * movePercent) + randomOffset();
      let newLng = currentLng + (lngDiff * movePercent) + randomOffset();

      // Calculate heading (direction of movement in degrees)
      const heading = Math.atan2(lngDiff, latDiff) * (180 / Math.PI);
      const normalizedHeading = (heading + 360) % 360;

      // Simulate speed (km/h) based on vehicle type - faster vehicles move more
      const baseSpeed = tracking.is_stopped ? 0 : 20 + Math.random() * 40;

      // Calculate new ETA based on remaining distance
      const remainingDistance = Math.sqrt(
        Math.pow(deliveryLat - newLat, 2) + Math.pow(deliveryLng - newLng, 2)
      );
      // Rough estimate: 1 degree ≈ 111km, average speed 30km/h
      const etaMinutes = Math.round((remainingDistance * 111 * 60) / 30);

      // Randomly toggle stopped status (5% chance)
      const shouldStop = !tracking.is_stopped && Math.random() < 0.05;
      const shouldResume = tracking.is_stopped && Math.random() < 0.3;

      const isNowStopped = shouldStop || (tracking.is_stopped && !shouldResume);

      // If stopped, don't update position
      if (isNowStopped) {
        newLat = currentLat;
        newLng = currentLng;
      }

      // Randomly toggle off-route status (3% chance to go off, 20% to return)
      const shouldGoOffRoute = tracking.is_on_route && Math.random() < 0.03;
      const shouldReturnToRoute = !tracking.is_on_route && Math.random() < 0.2;
      const isOnRoute = !shouldGoOffRoute && (tracking.is_on_route || shouldReturnToRoute);

      updates.push({
        id: tracking.id,
        current_latitude: newLat,
        current_longitude: newLng,
        heading: normalizedHeading,
        speed: isNowStopped ? 0 : baseSpeed,
        eta_minutes: etaMinutes,
        is_stopped: isNowStopped,
        stopped_since: isNowStopped && !tracking.is_stopped ? new Date().toISOString() : 
                       (isNowStopped ? tracking.stopped_since : null),
        is_on_route: isOnRoute,
        last_updated: new Date().toISOString(),
      });

      console.log(`Updating driver ${tracking.driver_id}: ${currentLat.toFixed(5)},${currentLng.toFixed(5)} -> ${newLat.toFixed(5)},${newLng.toFixed(5)}`);
    }

    // Apply all updates
    for (const update of updates) {
      const { error: updateError } = await supabase
        .from('active_tracking')
        .update(update)
        .eq('id', update.id);

      if (updateError) {
        console.error(`Error updating tracking ${update.id}:`, updateError);
      }
    }

    // Also insert tracking events for history
    const trackingEvents = updates.map(u => ({
      driver_id: trackingData?.find(t => t.id === u.id)?.driver_id,
      order_id: trackingData?.find(t => t.id === u.id)?.order_id,
      latitude: u.current_latitude,
      longitude: u.current_longitude,
      speed: u.speed,
      heading: u.heading,
      event_type: u.is_stopped ? 'stopped' : (u.is_on_route ? 'moving' : 'off_route'),
    })).filter(e => e.driver_id && e.order_id);

    if (trackingEvents.length > 0) {
      const { error: eventsError } = await supabase
        .from('tracking_events')
        .insert(trackingEvents);

      if (eventsError) {
        console.error('Error inserting tracking events:', eventsError);
      }
    }

    console.log(`Successfully updated ${updates.length} driver positions`);

    // Call check-driver-alerts function to generate alerts
    try {
      const alertsResponse = await fetch(`${supabaseUrl}/functions/v1/check-driver-alerts`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json'
        },
        // Item 776: sem prazo, a funcao do outro lado travada prende a rodada
        // inteira de posicoes (o lote vale mais que o alerta da rodada).
        signal: AbortSignal.timeout(TIMEOUT_CURTO_MS),
      });
      const alertsResult = await alertsResponse.json();
      console.log('Alerts check result:', alertsResult);
    } catch (alertError) {
      console.error('Error checking alerts:', alertError);
    }

    return jsonResponse({ 
      success: true, 
      updated: updates.length,
      ...(replayFixture ? { replay: { seq: replayStep?.seq ?? null, next_cursor: replayCursor + (replayStep ? 1 : 0), total_points: replayFixture.points.length } } : {}),
      message: `Updated ${updates.length} driver positions`
    }, 200, { ...corsFor(req), 'Content-Type': 'application/json' }, resolveContractVersion(req));

  } catch (error: unknown) {
    console.error('Simulation error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return erro(req, errorMessage, 500);
  }
});
