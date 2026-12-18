import { logger } from '@/utils/logger';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import type { DriverStatus, VehicleType } from '@/types';
import { qk } from '@/lib/queryKeys';
import { exigirLinhasGravadas, mensagemDeErroGravacao } from '@/lib/writeGuard';
import { cancelarTarefa, concluirTarefa, iniciarTarefa } from '@/services/navigationTelemetry';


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

const DRIVERS_COLUNAS = 'avg_delay_minutes,blacklist_reason,blacklisted,cancelled_deliveries,completed_deliveries,created_at,external_rating,external_success_rate,external_total_deliveries,failed_deliveries,failure_rate,first_seen_at,id,lalamove_id,last_active_at,last_delivery_at,last_evaluated_at,last_reply_at,name,notes,phone,photo_url,preferred_channel,rating,risk_level,risk_reasons,risk_score,status,success_rate,total_deliveries,updated_at,vehicle_plate,vehicle_type,whatsapp_checked_at,whatsapp_status,whitelisted';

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

async function fetchDriverById(id: string): Promise<DriverWithIncidents | null> {
  const { data: driver, error } = await supabase
    .from('drivers')
    .select('avg_delay_minutes,blacklist_reason,blacklisted,cancelled_deliveries,completed_deliveries,created_at,external_rating,external_success_rate,external_total_deliveries,failed_deliveries,failure_rate,first_seen_at,id,lalamove_id,last_active_at,last_delivery_at,last_evaluated_at,last_reply_at,name,notes,phone,photo_url,preferred_channel,rating,risk_level,risk_reasons,risk_score,status,success_rate,total_deliveries,updated_at,vehicle_plate,vehicle_type,whatsapp_checked_at,whatsapp_status,whitelisted')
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

async function updateDriver(id: string, input: UpdateDriverInput): Promise<void> {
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

async function addToWhitelist(id: string, reason?: string): Promise<void> {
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

async function removeFromWhitelist(id: string): Promise<void> {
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

async function addToBlacklist(id: string, reason: string): Promise<void> {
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

async function removeFromBlacklist(id: string): Promise<void> {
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

async function approveDriver(id: string): Promise<void> {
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

async function blockDriver(id: string, reason?: string): Promise<void> {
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

// Hooks
export function useDrivers() {
  return useQuery({
    queryKey: qk.drivers.all(),
    queryFn: fetchDrivers,
    staleTime: 30000,
  });
}

export function useDriver(id: string) {
  return useQuery({
    queryKey: ['driver', id],
    queryFn: () => fetchDriverById(id),
    enabled: !!id,
  });
}

/**
 * Etapa 290: `useDriver(id)` lê a chave `['driver', id]`, que `['drivers']` não
 * cobre. Sem esta invalidação o detalhe do motorista nasce com o dado de antes
 * de aprovar, bloquear ou mudar a lista. `useDriverIncidents` não precisa: a
 * chave dele (`['incidents','driver',id]`) já é coberta pelo prefixo `['incidents']`.
 */
function invalidarMotorista(queryClient: ReturnType<typeof useQueryClient>, id: string) {
  queryClient.invalidateQueries({ queryKey: qk.drivers.all() });
  queryClient.invalidateQueries({ queryKey: ['driver', id] });
}

export function useUpdateDriver() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateDriverInput }) =>
      updateDriver(id, data),
    onSuccess: (_data, { id }) => {
      invalidarMotorista(queryClient, id);
      toast.success('Motorista atualizado com sucesso.');
    },
    onError: (error) => {
      logger.error('Error updating driver:', error);
      toast.error(mensagemDeErroGravacao(error, 'Falha ao atualizar motorista.'));
    },
  });
}

export function useAddToWhitelist() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      addToWhitelist(id, reason),
    onSuccess: (_data, { id }) => {
      invalidarMotorista(queryClient, id);
      toast.success('Motorista adicionado à whitelist.');
    },
    onError: (error) => {
      logger.error('Error adding to whitelist:', error);
      toast.error(mensagemDeErroGravacao(error, 'Falha ao adicionar à whitelist.'));
    },
  });
}

export function useRemoveFromWhitelist() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => removeFromWhitelist(id),
    onSuccess: (_data, id) => {
      invalidarMotorista(queryClient, id);
      toast.success('Motorista removido da whitelist.');
    },
    onError: (error) => {
      logger.error('Error removing from whitelist:', error);
      toast.error(mensagemDeErroGravacao(error, 'Falha ao remover da whitelist.'));
    },
  });
}

export function useAddToBlacklist() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      addToBlacklist(id, reason),
    onSuccess: (_data, { id }) => {
      invalidarMotorista(queryClient, id);
      toast.success('Motorista adicionado à blacklist.');
    },
    onError: (error) => {
      logger.error('Error adding to blacklist:', error);
      toast.error(mensagemDeErroGravacao(error, 'Falha ao adicionar à blacklist.'));
    },
  });
}

export function useRemoveFromBlacklist() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => removeFromBlacklist(id),
    onSuccess: (_data, id) => {
      invalidarMotorista(queryClient, id);
      toast.success('Motorista removido da blacklist.');
    },
    onError: (error) => {
      logger.error('Error removing from blacklist:', error);
      toast.error(mensagemDeErroGravacao(error, 'Falha ao remover da blacklist.'));
    },
  });
}

export function useApproveDriver() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => {
      iniciarTarefa('aprovar_motorista');
      return approveDriver(id);
    },
    onSuccess: (_data, id) => {
      concluirTarefa('aprovar_motorista');
      invalidarMotorista(queryClient, id);
      queryClient.invalidateQueries({ queryKey: qk.pendingApprovals.all() });
      queryClient.invalidateQueries({ queryKey: qk.dashboardStats.all() });
      toast.success('Motorista aprovado.');
    },
    onError: (error) => {
      cancelarTarefa('aprovar_motorista');
      logger.error('Error approving driver:', error);
      toast.error(mensagemDeErroGravacao(error, 'Falha ao aprovar motorista.'));
    },
  });
}

export function useBlockDriver() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      blockDriver(id, reason),
    onSuccess: (_data, { id }) => {
      invalidarMotorista(queryClient, id);
      toast.success('Motorista bloqueado.');
    },
    onError: (error) => {
      logger.error('Error blocking driver:', error);
      toast.error(mensagemDeErroGravacao(error, 'Falha ao bloquear motorista.'));
    },
  });
}
