import { logger } from '@/utils/logger';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { qk } from '@/lib/queryKeys';
import { mensagemDeErroGravacao } from '@/lib/writeGuard';
import {
  fetchDrivers,
  fetchDriverById,
  restaurarEstadoMotorista,
  updateDriver,
  addToWhitelist,
  removeFromWhitelist,
  addToBlacklist,
  removeFromBlacklist,
  approveDriver,
  blockDriver,
  type DriverWithIncidents,
  type UpdateDriverInput,
} from '@/services/drivers';
import { cancelarTarefa, concluirTarefa, iniciarTarefa } from '@/services/navigationTelemetry';

export {
  fetchDrivers,
  fetchDriverById,
  restaurarEstadoMotorista,
  type DriverWithIncidents,
  type UpdateDriverInput,
};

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
