import { logger } from '@/utils/logger';
import type { DriverApproval, Order, Driver, OrderStatus } from '@/types';
import { supabase } from '@/integrations/supabase/client';
import type { DriverStatus, VehicleType } from '@/types';
import { exigirLinhasGravadas } from '@/lib/writeGuard';

export interface DriverWithIncidents {
  id: string;
  lalamoveId: string | null;
  name: string;
  phone: string | null;
  photoUrl: string | null;
  vehicleType: VehicleType;
  vehiclePlate: string | null;
  riskScore: number;
  riskLevel: string | null;
  status: DriverStatus;
  totalDeliveries: number;
  completedDeliveries: number;
  rating: number;
  whitelisted: boolean;
  blacklisted: boolean;
  blacklistReason: string | null;
  notes: string | null;
  lastActiveAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  incidentCount: number;
}

const DRIVERS_PAGE_SIZE = 1000;
const DRIVERS_MAX_PAGES = 50;

const DRIVERS_COLUNAS = `avg_delay_minutes,blacklist_reason,blacklisted,cancelled_deliveries,completed_deliveries,\
created_at,external_rating,external_success_rate,external_total_deliveries,failed_deliveries,\
failure_rate,first_seen_at,id,lalamove_id,last_active_at,last_delivery_at,last_evaluated_at,\
last_reply_at,name,notes,phone,photo_url,preferred_channel,rating,risk_level,risk_reasons,\
risk_score,status,success_rate,total_deliveries,updated_at,vehicle_plate,vehicle_type,\
whatsapp_checked_at,whatsapp_status,whitelisted`;

function consultaDrivers() {
  return supabase.from('drivers').select(DRIVERS_COLUNAS);
}

async function carregarPaginaDeDrivers(inicio: number) {
  const { data, error } = await consultaDrivers()
    .order('created_at', { ascending: false })
    .order('id', { ascending: true })
    .range(inicio, inicio + DRIVERS_PAGE_SIZE - 1);
  return { data: data ?? [], error };
}

export async function fetchDrivers(): Promise<DriverWithIncidents[]> {
  // Fetch drivers
  // Item 135: a lista de motoristas vinha inteira e o PostgREST corta em 1000
  // linhas sem erro — acima disso o motorista mais antigo desaparecia da tela.
  type DriverRow = Awaited<
    ReturnType<typeof carregarPaginaDeDrivers>
  >['data'][number];
  const linhasDriver: DriverRow[] = [];
  let driversError: unknown = null;
  for (let pagina = 0; pagina < DRIVERS_MAX_PAGES; pagina++) {
    const inicio = pagina * DRIVERS_PAGE_SIZE;
    const { data: linhas, error: erroLote } = await carregarPaginaDeDrivers(inicio);
    if (erroLote) { driversError = erroLote; break; }
    linhasDriver.push(...linhas);
    if (linhas.length < DRIVERS_PAGE_SIZE) break;
  }

  if (driversError) {
    logger.error('Error fetching drivers:', driversError);
    throw driversError;
  }

  // Etapa 175: `driver_incidents` cresce sem teto e o PostgREST corta a
  // resposta no maximo de linhas (1000) sem devolver erro. Acima disso o mapa
  // abaixo contava so a fatia e o cartao de incidentes por motorista ficava
  // menor que o real. O teto explicito deixa o corte visivel no log em vez de
  // silencioso; a correcao definitiva e a agregacao no banco (RPC com GROUP BY).
  const INCIDENT_SCAN_LIMIT = 5000;
  const { data: incidentCounts, error: incidentError } = await supabase
    .from('driver_incidents')
    .select('driver_id')
    .eq('resolved', false)
    .limit(INCIDENT_SCAN_LIMIT);

  // Sem a lista de incidentes, todo motorista pareceria limpo: melhor falhar
  // a lista inteira do que publicar risco zero por falha de consulta.
  if (incidentError) {
    logger.error('Error fetching incidents:', incidentError);
    throw incidentError;
  }
  if ((incidentCounts?.length ?? 0) >= INCIDENT_SCAN_LIMIT) {
    logger.error(
      `Incidentes nao resolvidos chegaram ao teto de ${INCIDENT_SCAN_LIMIT}: a contagem por motorista esta subestimada. Agregue no banco (etapa 175).`,
    );
  }

  // Count incidents per driver
  const incidentMap = new Map<string, number>();
  (incidentCounts || []).forEach(inc => {
    const count = incidentMap.get(inc.driver_id) || 0;
    incidentMap.set(inc.driver_id, count + 1);
  });

  return (linhasDriver || []).map((driver): DriverWithIncidents => ({
    id: driver.id,
    lalamoveId: driver.lalamove_id,
    name: driver.name,
    phone: driver.phone,
    photoUrl: driver.photo_url,
    vehicleType: driver.vehicle_type,
    vehiclePlate: driver.vehicle_plate,
    riskScore: driver.risk_score ?? 5.0,
    riskLevel: driver.risk_level,
    status: driver.status,
    totalDeliveries: driver.total_deliveries ?? 0,
    completedDeliveries: driver.completed_deliveries ?? 0,
    rating: driver.rating ?? 5.0,
    whitelisted: driver.whitelisted ?? false,
    blacklisted: driver.blacklisted ?? false,
    blacklistReason: driver.blacklist_reason,
    notes: driver.notes,
    lastActiveAt: driver.last_active_at ? new Date(driver.last_active_at) : null,
    createdAt: new Date(driver.created_at),
    updatedAt: new Date(driver.updated_at),
    incidentCount: incidentMap.get(driver.id) || 0,
  }));
}

export async function fetchDriverById(id: string): Promise<DriverWithIncidents | null> {
  const { data: driver, error } = await supabase
    .from('drivers')
    .select(`avg_delay_minutes,blacklist_reason,blacklisted,cancelled_deliveries,completed_deliveries,\
created_at,external_rating,external_success_rate,external_total_deliveries,failed_deliveries,\
failure_rate,first_seen_at,id,lalamove_id,last_active_at,last_delivery_at,last_evaluated_at,\
last_reply_at,name,notes,phone,photo_url,preferred_channel,rating,risk_level,risk_reasons,\
risk_score,status,success_rate,total_deliveries,updated_at,vehicle_plate,vehicle_type,\
whatsapp_checked_at,whatsapp_status,whitelisted`)
    .eq('id', id)
    .maybeSingle();

  if (error) {
    logger.error('Error fetching driver:', error);
    throw error;
  }

  if (!driver) return null;

  const { data: incidents } = await supabase
    .from('driver_incidents')
    .select('id')
    .eq('driver_id', id)
    .eq('resolved', false);

  return {
    id: driver.id,
    lalamoveId: driver.lalamove_id,
    name: driver.name,
    phone: driver.phone,
    photoUrl: driver.photo_url,
    vehicleType: driver.vehicle_type,
    vehiclePlate: driver.vehicle_plate,
    riskScore: driver.risk_score ?? 5.0,
    riskLevel: driver.risk_level,
    status: driver.status,
    totalDeliveries: driver.total_deliveries ?? 0,
    completedDeliveries: driver.completed_deliveries ?? 0,
    rating: driver.rating ?? 5.0,
    whitelisted: driver.whitelisted ?? false,
    blacklisted: driver.blacklisted ?? false,
    blacklistReason: driver.blacklist_reason,
    notes: driver.notes,
    lastActiveAt: driver.last_active_at ? new Date(driver.last_active_at) : null,
    createdAt: new Date(driver.created_at),
    updatedAt: new Date(driver.updated_at),
    incidentCount: incidents?.length || 0,
  };
}

export interface UpdateDriverInput {
  name?: string;
  phone?: string;
  photo_url?: string;
  vehicle_type?: VehicleType;
  vehicle_plate?: string;
  status?: DriverStatus;
  whitelisted?: boolean;
  blacklisted?: boolean;
  blacklist_reason?: string;
  notes?: string;
  risk_score?: number;
  risk_level?: string;
}

export async function updateDriver(id: string, input: UpdateDriverInput): Promise<void> {
  const { data, error } = await supabase
    .from('drivers')
    .update(input)
    .eq('id', id)
    .select('id');

  if (error) {
    logger.error('Error updating driver:', error);
    throw error;
  }
  exigirLinhasGravadas(data, 'atualizar este motorista');
}

export async function addToWhitelist(id: string, reason?: string): Promise<void> {
  const { data, error } = await supabase
    .from('drivers')
    .update({
      whitelisted: true,
      blacklisted: false,
      status: 'WHITELIST' as DriverStatus,
      notes: reason || 'Adicionado à whitelist',
    })
    .eq('id', id)
    .select('id');

  if (error) throw error;
  exigirLinhasGravadas(data, 'adicionar este motorista à whitelist');
}

export async function removeFromWhitelist(id: string): Promise<void> {
  const { data, error } = await supabase
    .from('drivers')
    .update({
      whitelisted: false,
      status: 'APPROVED' as DriverStatus,
    })
    .eq('id', id)
    .select('id');

  if (error) throw error;
  exigirLinhasGravadas(data, 'remover este motorista da whitelist');
}

export async function addToBlacklist(id: string, reason: string): Promise<void> {
  const { data, error } = await supabase
    .from('drivers')
    .update({
      blacklisted: true,
      whitelisted: false,
      status: 'BLACKLIST' as DriverStatus,
      blacklist_reason: reason,
    })
    .eq('id', id)
    .select('id');

  if (error) throw error;
  exigirLinhasGravadas(data, 'adicionar este motorista à blacklist');
}

export async function removeFromBlacklist(id: string): Promise<void> {
  const { data, error } = await supabase
    .from('drivers')
    .update({
      blacklisted: false,
      status: 'PENDING_APPROVAL' as DriverStatus,
      blacklist_reason: null,
    })
    .eq('id', id)
    .select('id');

  if (error) throw error;
  exigirLinhasGravadas(data, 'remover este motorista da blacklist');
}

export async function approveDriver(id: string): Promise<void> {
  const { data, error } = await supabase
    .from('drivers')
    .update({
      status: 'APPROVED' as DriverStatus,
    })
    .eq('id', id)
    .select('id');

  if (error) throw error;
  exigirLinhasGravadas(data, 'aprovar este motorista');
}

export async function blockDriver(id: string, reason?: string): Promise<void> {
  const { data, error } = await supabase
    .from('drivers')
    .update({
      status: 'BLOCKED' as DriverStatus,
      notes: reason || 'Bloqueado manualmente',
    })
    .eq('id', id)
    .select('id');

  if (error) throw error;
  exigirLinhasGravadas(data, 'bloquear este motorista');
}

/**
 * Etapa 152: devolve o motorista ao estado que tinha antes de uma acao em lote.
 * Grava so os campos que a acao mexe, para nao sobrescrever o resto.
 */
export async function restaurarEstadoMotorista(d: DriverWithIncidents): Promise<void> {
  const { error } = await supabase
    .from('drivers')
    .update({
      status: d.status,
      whitelisted: d.whitelisted,
      blacklisted: d.blacklisted,
      blacklist_reason: d.blacklistReason,
      notes: d.notes,
    })
    .eq('id', d.id);

  if (error) throw error;
}


// --- Fila de aprovacao de motoristas (driver_approval_queue) ---
interface ApprovalDataRow {
  id: string;
  driver_id: string;
  order_id: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  risk_score: number;
  risk_factors: string[] | null;
  requested_at: string;
  reviewed_at: string | null;
  reviewed_by: string | null;
  notes: string | null;
  approval_priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT' | 'CRITICAL' | null;
  drivers: {
    id: string; lalamove_id: string | null; name: string; phone: string | null;
    photo_url: string | null; vehicle_type: string; vehicle_plate: string | null;
    risk_score: number | null; status: string; total_deliveries: number | null;
    completed_deliveries: number | null; rating: number | null;
    last_active_at: string | null; created_at: string;
  } | null;
  lalamove_orders: {
    id: string; lalamove_id: string; internal_order_id: string | null;
    status: string; pickup_address: string; delivery_address: string;
    customer_name: string; customer_phone: string | null; scheduled_at: string | null;
    estimated_delivery: string | null; vehicle_type: string; total_cost: number;
    currency: string; tags: string[] | null; created_at: string; updated_at: string;
  } | null;
}

const SELECT_QUERY = `
  *,
  drivers:driver_id (
    id, lalamove_id, name, phone, photo_url, vehicle_type, vehicle_plate,
    risk_score, status, total_deliveries, completed_deliveries, rating,
    last_active_at, created_at
  ),
  lalamove_orders:order_id (
    id, lalamove_id, internal_order_id, status, pickup_address, delivery_address,
    customer_name, customer_phone, scheduled_at, estimated_delivery, vehicle_type,
    total_cost, currency, tags, created_at, updated_at
  )
`;

export function mapApprovalData(data: ApprovalDataRow[]): DriverApproval[] {
  return data.map((approval): DriverApproval => {
    const d = approval.drivers;
    const o = approval.lalamove_orders;

    const driver: Driver = {
      id: d?.id ?? '', lalamoveId: d?.lalamove_id ?? '', name: d?.name ?? 'Motorista',
      phone: d?.phone ?? '', photoUrl: d?.photo_url ?? undefined,
      vehicleType: (d?.vehicle_type as VehicleType) ?? 'MOTORCYCLE',
      vehiclePlate: d?.vehicle_plate ?? '', riskScore: Number(d?.risk_score ?? 5),
      status: (d?.status as DriverStatus) ?? 'PENDING_APPROVAL',
      totalDeliveries: d?.total_deliveries ?? 0, completedDeliveries: d?.completed_deliveries ?? 0,
      rating: Number(d?.rating ?? 5), incidents: [],
      lastActiveAt: d?.last_active_at ? new Date(d.last_active_at) : new Date(),
      createdAt: d?.created_at ? new Date(d.created_at) : new Date(),
    };

    const order: Order = {
      id: o?.id ?? '', lalamoveId: o?.lalamove_id ?? '',
      internalOrderId: o?.internal_order_id ?? undefined,
      status: (o?.status as OrderStatus) ?? 'PENDING',
      pickupAddress: o?.pickup_address ?? '', deliveryAddress: o?.delivery_address ?? '',
      customerName: o?.customer_name ?? '', customerPhone: o?.customer_phone ?? '',
      scheduledAt: o?.scheduled_at ? new Date(o.scheduled_at) : new Date(),
      estimatedDelivery: o?.estimated_delivery ? new Date(o.estimated_delivery) : undefined,
      vehicleType: (o?.vehicle_type as VehicleType) ?? 'MOTORCYCLE',
      totalCost: Number(o?.total_cost ?? 0), currency: o?.currency ?? 'BRL',
      tags: o?.tags ?? [],
      createdAt: o?.created_at ? new Date(o.created_at) : new Date(),
      updatedAt: o?.updated_at ? new Date(o.updated_at) : new Date(),
    };

    return {
      id: approval.id, driverId: approval.driver_id, driver,
      orderId: approval.order_id, order, status: approval.status,
      riskScore: Number(approval.risk_score), riskFactors: approval.risk_factors ?? [],
      requestedAt: new Date(approval.requested_at),
      reviewedAt: approval.reviewed_at ? new Date(approval.reviewed_at) : undefined,
      reviewedBy: approval.reviewed_by ?? undefined,
      notes: approval.notes ?? undefined,
      approvalPriority: approval.approval_priority ?? undefined,
    };
  });
}

export const PENDING_PAGE_SIZE = 20;

export interface PendingApprovalsResult {
  approvals: DriverApproval[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/** Guarda defensiva: o hook também é chamado sem argumento, e NaN/0/negativo gera intervalo inválido. */
export function normalizarPagina(page: number): number {
  return Number.isFinite(page) ? Math.max(1, Math.trunc(page)) : 1;
}

// Etapa 222: cortar em 50 sem paginar escondia as solicitações mais antigas (a
// ordenação é decrescente) enquanto o cartão "Pend." mostrava o total real —
// pedidos parados esperando decisão que ninguém conseguia abrir.
export async function fetchPendingApprovals(page: number): Promise<PendingApprovalsResult> {
  const safePage = normalizarPagina(page);
  const from = (safePage - 1) * PENDING_PAGE_SIZE;

  const { data, error, count } = await supabase
    .from('driver_approval_queue').select(SELECT_QUERY, { count: 'exact' })
    .eq('status', 'PENDING').order('requested_at', { ascending: true })
    .range(from, from + PENDING_PAGE_SIZE - 1);
  if (error) { logger.error('Error fetching approvals:', error); throw error; }

  const totalCount = count ?? 0;
  return {
    approvals: mapApprovalData((data || []) as unknown as ApprovalDataRow[]),
    totalCount,
    page: safePage,
    pageSize: PENDING_PAGE_SIZE,
    totalPages: Math.max(1, Math.ceil(totalCount / PENDING_PAGE_SIZE)),
  };
}

export async function fetchApprovalHistory(): Promise<DriverApproval[]> {
  const { data, error } = await supabase
    .from('driver_approval_queue').select(SELECT_QUERY)
    .in('status', ['APPROVED', 'REJECTED']).order('reviewed_at', { ascending: false }).limit(50);
  if (error) { logger.error('Error fetching approval history:', error); throw error; }
  return mapApprovalData(data || []);
}

const RISK_PAGE_SIZE = 1000;

// Percorre as paginas de risco pendente somando pagina por pagina. O PostgREST
// corta a resposta no maximo de linhas sem erro, entao nenhuma pagina pode ser
// tomada como o conjunto completo.
async function fetchPendingRiskValues(): Promise<{ sum: number; count: number }> {
  // O divisor e o count exato de PENDING (mesmo numero do cartao pending), nao
  // o total de linhas varridas: linha com risk_score nulo nao entra na media.
  const { count: pendingCount, error: countError } = await supabase
    .from('driver_approval_queue')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'PENDING');

  if (countError) { logger.error('Error counting pending approvals:', countError); throw countError; }

  let sum = 0;
  let count = 0;
  for (let from = 0; ; from += RISK_PAGE_SIZE) {
    const { data, error } = await supabase
      .from('driver_approval_queue')
      .select('risk_score')
      .eq('status', 'PENDING')
      .order('id', { ascending: true })
      .range(from, from + RISK_PAGE_SIZE - 1);

    if (error) { logger.error('Error fetching pending risk scores:', error); throw error; }

    const rows = data || [];
    for (const row of rows) {
      count += 1;
      if (typeof row.risk_score === 'number') sum += row.risk_score;
    }
    // Pagina incompleta prova que acabou; pagina cheia pode ser o teto do
    // PostgREST, por isso a proxima pagina e sempre tentada.
    if (rows.length < RISK_PAGE_SIZE) return { sum, count: pendingCount ?? count };
  }
}

export async function fetchApprovalStats() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayIso = today.toISOString();

  const [pending, approved, rejected, pendingData] = await Promise.all([
    supabase.from('driver_approval_queue').select('*', { count: 'exact', head: true }).eq('status', 'PENDING'),
    supabase.from('driver_approval_queue').select('*', { count: 'exact', head: true }).eq('status', 'APPROVED').gte('reviewed_at', todayIso),
    supabase.from('driver_approval_queue').select('*', { count: 'exact', head: true }).eq('status', 'REJECTED').gte('reviewed_at', todayIso),
    fetchPendingRiskValues(),
  ]);

  // Etapa 176: a media vem de todas as paginas (fetchPendingRiskValues) dividida
  // pelo count exato de PENDING, nunca do tamanho de uma pagina do PostgREST.
  const avgRiskScore = pendingData.count > 0 ? pendingData.sum / pendingData.count : 0;

  return {
    pending: pending.count || 0,
    approvedToday: approved.count || 0,
    rejectedToday: rejected.count || 0,
    avgRiskScore,
  };
}


// --- Acoes da fila de aprovacao (RPCs + desfazer) ---

export const ALREADY_DECIDED = 'ALREADY_DECIDED';

export class ApprovalAlreadyDecidedError extends Error {
  constructor() {
    super(ALREADY_DECIDED);
  }
}

export type QueueDecision = 'APPROVED' | 'REJECTED';

export async function decidirFila(
  rpc: 'aprovar_motorista_da_fila' | 'rejeitar_motorista_da_fila',
  approvalId: string,
  notes: string,
) {
  const { data, error } = await supabase.rpc(rpc, { p_approval_id: approvalId, p_notes: notes });
  if (error) throw error;
  if (data !== true) throw new ApprovalAlreadyDecidedError();
}

export type ClassificacaoParams = {
  p_approval_id: string;
  p_queue_status: QueueDecision;
  p_driver_status: 'WHITELIST' | 'BLACKLIST';
  p_risk_level: string;
  p_risk_score: number;
  p_notes: string;
  p_blacklist_reason: string | null;
  p_whitelisted: boolean;
};

export async function classificarFila(params: ClassificacaoParams) {
  const { data, error } = await supabase.rpc('classificar_motorista_da_fila', params);
  if (error) throw error;
  if (data !== true) throw new ApprovalAlreadyDecidedError();
}

/**
 * Etapa 189: o que precisa voltar se o gestor desfizer uma whitelist/blacklist.
 * Capturado ANTES do update, porque o proprio update sobrescreve esses campos
 * (inclusive o risk score calculado pelo evaluate-driver).
 */
export type RiskState = {
  status: DriverStatus | null;
  blacklisted: boolean | null;
  whitelisted: boolean | null;
  risk_level: string | null;
  risk_score: number | null;
  blacklist_reason: string | null;
};

export async function captureRiskState(driverId: string): Promise<RiskState | null> {
  const { data } = await supabase.from('drivers')
    .select('status, blacklisted, whitelisted, risk_level, risk_score, blacklist_reason')
    .eq('id', driverId)
    .maybeSingle();
  // Falhar aqui nao pode impedir a acao em si: o desfazer degrada para devolver
  // o motorista para a fila (o evaluate-driver recalcula o score depois).
  return (data as RiskState | null) ?? null;
}

/** Reabre a solicitacao somente se ela ainda estiver no status que a decisao deixou. */
export async function reabrirSolicitacao(approvalId: string, statusDecidido: QueueDecision): Promise<boolean> {
  const { data: reaberta } = await supabase.from('driver_approval_queue')
    .update({ status: 'PENDING', reviewed_at: null, decision_notes: null })
    .eq('id', approvalId)
    .eq('status', statusDecidido)
    .select('id');
  return Boolean(reaberta && reaberta.length > 0);
}

/** Desfaz a aprovacao/rejeicao simples: reabre a fila e devolve o motorista para PENDING_APPROVAL. */
export async function desfazerDecisaoDaFila(
  approvalId: string,
  driverId: string,
  statusDecidido: QueueDecision,
  statusPermanenteNoMotorista: DriverStatus,
): Promise<void> {
  const reaberta = await reabrirSolicitacao(approvalId, statusDecidido);
  if (reaberta) {
    await supabase.from('drivers')
      .update({ status: 'PENDING_APPROVAL' })
      .eq('id', driverId)
      .eq('status', statusPermanenteNoMotorista);
  }
}

/** Desfaz uma decisao permanente (whitelist/blacklist) voltando o estado capturado antes. */
export async function desfazerDecisaoPermanente(
  approvalId: string,
  driverId: string,
  anterior: RiskState | null,
  statusDecidido: QueueDecision,
  statusPermanente: 'WHITELIST' | 'BLACKLIST',
): Promise<void> {
  const reaberta = await reabrirSolicitacao(approvalId, statusDecidido);
  if (!reaberta) return;
  const patch = anterior
    ? {
        // status nulo no banco nao e valor valido para o update: omite o
        // campo em vez de gravar null por cima do estado que o motorista tinha.
        ...(anterior.status ? { status: anterior.status } : {}),
        blacklisted: anterior.blacklisted,
        whitelisted: anterior.whitelisted,
        risk_level: anterior.risk_level,
        risk_score: anterior.risk_score,
        blacklist_reason: anterior.blacklist_reason,
      }
    : { status: 'PENDING_APPROVAL' as const, blacklisted: false, whitelisted: false };
  await supabase.from('drivers').update(patch).eq('id', driverId).eq('status', statusPermanente);
}
