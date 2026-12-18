import { logger } from '@/utils/logger';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { exigirLinhasGravadas, mensagemDeErroGravacao } from '@/lib/writeGuard';
import type { IncidentType, IncidentSeverity } from '@/types';
import type { TablesUpdate } from '@/integrations/supabase/types';
import { qk } from '@/lib/queryKeys';


export interface Incident {
  id: string;
  driverId: string;
  driverName?: string;
  type: IncidentType;
  severity: IncidentSeverity;
  description: string;
  orderId: string | null;
  reportedBy: string | null;
  evidenceUrls: string[] | null;
  resolved: boolean;
  resolvedAt: Date | null;
  resolutionNotes: string | null;
  createdAt: Date;
}

export interface CreateIncidentInput {
  driver_id: string;
  type: IncidentType;
  severity: IncidentSeverity;
  description: string;
  order_id?: string;
  reported_by?: string;
  evidence_urls?: string[];
}

export interface UpdateIncidentInput {
  type?: IncidentType;
  severity?: IncidentSeverity;
  description?: string;
  resolved?: boolean;
  resolution_notes?: string;
}

// Etapa 176: o PostgREST devolve no maximo o numero de linhas configurado no
// projeto e nao avisa quando corta. A tela mostrava esse numero como "Total"
// de incidentes. A listagem passa a pedir paginas explicitas e o cartao de
// total vem de um count exato no banco.
const INCIDENTS_PAGE_SIZE = 1000;

async function fetchIncidentsPage(from: number): Promise<Incident[]> {
  const { data, error } = await supabase
    .from('driver_incidents')
    .select(`
      *,
      drivers (name)
    `)
    .order('created_at', { ascending: false })
    .range(from, from + INCIDENTS_PAGE_SIZE - 1);

  if (error) {
    logger.error('Error fetching incidents:', error);
    throw error;
  }

  return (data || []).map((inc): Incident => ({
    id: inc.id,
    driverId: inc.driver_id,
    driverName: (inc.drivers as { name: string } | null)?.name || 'Desconhecido',
    type: inc.type,
    severity: inc.severity,
    description: inc.description,
    orderId: inc.order_id,
    reportedBy: inc.reported_by,
    evidenceUrls: inc.evidence_urls,
    resolved: inc.resolved ?? false,
    resolvedAt: inc.resolved_at ? new Date(inc.resolved_at) : null,
    resolutionNotes: inc.resolution_notes,
    createdAt: new Date(inc.created_at),
  }));
}

async function fetchIncidents(): Promise<Incident[]> {
  const all: Incident[] = [];
  for (let from = 0; ; from += INCIDENTS_PAGE_SIZE) {
    const page = await fetchIncidentsPage(from);
    all.push(...page);
    if (page.length < INCIDENTS_PAGE_SIZE) return all;
  }
}

/** UX-149: abrir um incidente por link (`?incidente=<id>`) mesmo quando ele nao
 *  esta na lista carregada (incidente antigo, por exemplo). */
async function fetchIncidentById(id: string): Promise<Incident | null> {
  const { data: inc, error } = await supabase
    .from('driver_incidents')
    .select(`
      id,
      driver_id,
      type,
      severity,
      description,
      order_id,
      reported_by,
      evidence_urls,
      resolved,
      resolved_at,
      resolution_notes,
      created_at,
      drivers (name)
    `)
    .eq('id', id)
    .maybeSingle();

  if (error) {
    logger.error('Error fetching incident by id:', error);
    throw error;
  }
  if (!inc) return null;

  return {
    id: inc.id,
    driverId: inc.driver_id,
    driverName: (inc.drivers as { name: string } | null)?.name || 'Desconhecido',
    type: inc.type,
    severity: inc.severity,
    description: inc.description,
    orderId: inc.order_id,
    reportedBy: inc.reported_by,
    evidenceUrls: inc.evidence_urls,
    resolved: inc.resolved ?? false,
    resolvedAt: inc.resolved_at ? new Date(inc.resolved_at) : null,
    resolutionNotes: inc.resolution_notes,
    createdAt: new Date(inc.created_at),
  };
}

export interface IncidentCounts {
  total: number;
  open: number;
  critical: number;
  resolved: number;
}

// Totais dos cartoes vem de count exato no banco (etapa 176); antes vinham do
// tamanho do array devolvido, que o PostgREST pode ter cortado.
export async function fetchIncidentCounts(): Promise<IncidentCounts> {
  const head = { count: 'exact' as const, head: true };
  const [total, open, critical, resolved] = await Promise.all([
    supabase.from('driver_incidents').select('*', head),
    supabase.from('driver_incidents').select('*', head).eq('resolved', false),
    supabase.from('driver_incidents').select('*', head).eq('resolved', false).in('severity', ['HIGH', 'CRITICAL']),
    supabase.from('driver_incidents').select('*', head).eq('resolved', true),
  ]);

  const firstError = total.error ?? open.error ?? critical.error ?? resolved.error;
  if (firstError) {
    logger.error('Error counting incidents:', firstError);
    throw firstError;
  }

  return {
    total: total.count ?? 0,
    open: open.count ?? 0,
    critical: critical.count ?? 0,
    resolved: resolved.count ?? 0,
  };
}

async function fetchIncidentsByDriver(driverId: string): Promise<Incident[]> {
  const { data, error } = await supabase
    .from('driver_incidents')
    .select('created_at,description,driver_id,evidence_urls,id,metadata,order_id,reported_by,resolution_notes,resolved,resolved_at,severity,type')
    .eq('driver_id', driverId)
    .order('created_at', { ascending: false })
    .limit(INCIDENTS_PAGE_SIZE);

  if (error) {
    logger.error('Error fetching driver incidents:', error);
    throw error;
  }

  return (data || []).map((inc): Incident => ({
    id: inc.id,
    driverId: inc.driver_id,
    type: inc.type,
    severity: inc.severity,
    description: inc.description,
    orderId: inc.order_id,
    reportedBy: inc.reported_by,
    evidenceUrls: inc.evidence_urls,
    resolved: inc.resolved ?? false,
    resolvedAt: inc.resolved_at ? new Date(inc.resolved_at) : null,
    resolutionNotes: inc.resolution_notes,
    createdAt: new Date(inc.created_at),
  }));
}

async function createIncident(input: CreateIncidentInput): Promise<Incident> {
  const { data, error } = await supabase
    .from('driver_incidents')
    .insert(input)
    .select()
    .single();

  if (error) {
    logger.error('Error creating incident:', error);
    throw error;
  }

  // Recalculate driver risk score
  await recalculateDriverRiskScore(input.driver_id);

  return {
    id: data.id,
    driverId: data.driver_id,
    type: data.type,
    severity: data.severity,
    description: data.description,
    orderId: data.order_id,
    reportedBy: data.reported_by,
    evidenceUrls: data.evidence_urls,
    resolved: data.resolved ?? false,
    resolvedAt: data.resolved_at ? new Date(data.resolved_at) : null,
    resolutionNotes: data.resolution_notes,
    createdAt: new Date(data.created_at),
  };
}

async function updateIncident(id: string, input: UpdateIncidentInput): Promise<void> {
  // supabase-js >= 2.116: Record<string, unknown> e rejeitado em .update()
  // (RejectExcessProperties); usar o tipo gerado da tabela.
  const updateData: TablesUpdate<'driver_incidents'> = { ...input };
  
  if (input.resolved) {
    updateData.resolved_at = new Date().toISOString();
  }

  const { data: incident, error } = await supabase
    .from('driver_incidents')
    .update(updateData)
    .eq('id', id)
    .select('driver_id')
    .single();

  if (error) {
    logger.error('Error updating incident:', error);
    throw error;
  }

  // Recalculate driver risk score
  if (incident) {
    await recalculateDriverRiskScore(incident.driver_id);
  }
}

async function deleteIncident(id: string): Promise<void> {
  // First get the driver_id
  const { data: incident } = await supabase
    .from('driver_incidents')
    .select('driver_id')
    .eq('id', id)
    .single();

  const { data: removidas, error } = await supabase
    .from('driver_incidents')
    .delete()
    .eq('id', id)
    .select('id');

  if (error) {
    logger.error('Error deleting incident:', error);
    throw error;
  }
  exigirLinhasGravadas(removidas, 'excluir este incidente');

  // Recalculate driver risk score
  if (incident) {
    await recalculateDriverRiskScore(incident.driver_id);
  }
}

async function resolveIncident(id: string, notes: string): Promise<void> {
  const { data: incident, error } = await supabase
    .from('driver_incidents')
    .update({
      resolved: true,
      resolved_at: new Date().toISOString(),
      resolution_notes: notes,
    })
    .eq('id', id)
    .select('driver_id')
    .single();

  if (error) {
    logger.error('Error resolving incident:', error);
    throw error;
  }

  // Recalculate driver risk score
  if (incident) {
    await recalculateDriverRiskScore(incident.driver_id);
  }
}

// M-031: o score do motorista tem uma unica fonte, a edge `evaluate-driver` (fatores
// ponderados, WEIGHTS em evaluate-driver/index.ts). O recalculo local usava outra
// matematica e desconhecia whitelist/blacklist/status, entao criar, editar, resolver
// ou apagar um incidente de um motorista na blacklist rebaixava o score de 10 para o
// valor da formula do navegador ? e a tela mostrava risco diferente conforme a ultima
// acao. Falha aqui nao pode derrubar a mutation do incidente, que ja foi gravada.
async function recalculateDriverRiskScore(driverId: string): Promise<void> {
  try {
    const { error } = await supabase.functions.invoke('evaluate-driver', {
      body: { driverId, triggeredBy: 'MANUAL' },
    });
    if (error) {
      logger.error('Error recalculating driver risk via evaluate-driver:', error);
    }
  } catch (err) {
    logger.error('Unexpected error recalculating driver risk:', err);
  }
}

// Hooks
export function useIncidents() {
  return useQuery({
    queryKey: qk.incidents.all(),
    queryFn: fetchIncidents,
    staleTime: 30000,
  });
}

export function useIncidentById(id: string | null) {
  return useQuery({
    queryKey: ['incidents', 'detail', id],
    queryFn: () => fetchIncidentById(id as string),
    enabled: Boolean(id),
    staleTime: 30000,
  });
}

export function useIncidentCounts() {
  return useQuery({
    queryKey: ['incidents', 'counts'],
    queryFn: fetchIncidentCounts,
  });
}

export function useDriverIncidents(driverId: string) {
  return useQuery({
    queryKey: ['incidents', 'driver', driverId],
    queryFn: () => fetchIncidentsByDriver(driverId),
    enabled: !!driverId,
  });
}

export function useCreateIncident() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createIncident,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.incidents.all() });
      queryClient.invalidateQueries({ queryKey: qk.drivers.all() });
      toast.success('Incidente registrado com sucesso.');
    },
    onError: (error) => {
      logger.error('Error creating incident:', error);
      toast.error('Falha ao registrar incidente.');
    },
  });
}

export function useUpdateIncident() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateIncidentInput }) =>
      updateIncident(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.incidents.all() });
      queryClient.invalidateQueries({ queryKey: qk.drivers.all() });
      toast.success('Incidente atualizado com sucesso.');
    },
    onError: (error) => {
      logger.error('Error updating incident:', error);
      toast.error('Falha ao atualizar incidente.');
    },
  });
}

export function useDeleteIncident() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteIncident,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.incidents.all() });
      queryClient.invalidateQueries({ queryKey: qk.drivers.all() });
      toast.success('Incidente excluído com sucesso.');
    },
    onError: (error) => {
      logger.error('Error deleting incident:', error);
      toast.error(mensagemDeErroGravacao(error, 'Falha ao excluir incidente.'));
    },
  });
}

export function useResolveIncident() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, notes }: { id: string; notes: string }) =>
      resolveIncident(id, notes),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.incidents.all() });
      queryClient.invalidateQueries({ queryKey: qk.drivers.all() });
      toast.success('Incidente resolvido com sucesso.');
    },
    onError: (error) => {
      logger.error('Error resolving incident:', error);
      toast.error('Falha ao resolver incidente.');
    },
  });
}
