import { useCallback, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2 as ApproveIcon, Ban as BlockIcon, Shield as ShieldIcon, Trash2 as TrashIcon } from 'lucide-react';
import { useUndoableAction } from '@/components/ui/undo-toast';
import { showUndoToast } from '@/hooks/useGlobalUndo';
import { exportToCSV } from '@/lib/exportUtils';
import { createSwipeAction } from '@/components/ui/swipeable-list';
import { defaultFilters, type DriverFilters } from '@/components/drivers/AdvancedFilters';
import { filtrosDaUrl, filtrosParaUrl } from '@/lib/driverFiltersUrl';
import { buildDriverStats } from './driverStats';
import { useSearchParamsState } from '@/hooks/useSearchParamsState';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useListaProgressiva } from '@/hooks/useListaProgressiva';
import { useFuseSearchWithMatches } from '@/hooks/useFuseSearch';
import {
  useDrivers,
  useApproveDriver,
  useBlockDriver,
  useAddToWhitelist,
  useAddToBlacklist,
  useRemoveFromWhitelist,
  useRemoveFromBlacklist,
  restaurarEstadoMotorista,
  type DriverWithIncidents,
} from '@/hooks/useDrivers';
import type { DriverStatus } from '@/types';
import { qk } from '@/lib/queryKeys';

export function useDriversPageController() {
  const [searchQuery, setSearchQuery] = useState('');
  // Etapa 534: a busca fuzzy roda 300 ms depois da ultima tecla.
  const debouncedSearchQuery = useDebouncedValue(searchQuery, 300);
  // Etapa 153: filtros usam replace, para o Voltar nao gastar um clique por filtro.
  const [statusFilter, setStatusFilter] = useSearchParamsState<DriverStatus | 'ALL'>('status', 'ALL', undefined, {
    replace: true,
  });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [profileDriver, setProfileDriver] = useState<DriverWithIncidents | null>(null);
  const [dialogType, setDialogType] = useState<'whitelist' | 'blacklist' | 'block'>('whitelist');
  const [selectedDriver, setSelectedDriver] = useState<DriverWithIncidents | null>(null);
  const [reasonText, setReasonText] = useState('');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  // Os filtros avancados tambem vao para a URL: link copiado abre a mesma visao.
  const [filtrosUrl, setFiltrosUrl] = useSearchParamsState<string>('filtros', '', undefined, { replace: true });
  const advancedFilters = useMemo(() => filtrosDaUrl(filtrosUrl), [filtrosUrl]);
  const setAdvancedFilters = useCallback(
    (proximo: DriverFilters) => setFiltrosUrl(filtrosParaUrl(proximo)),
    [setFiltrosUrl],
  );
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkProcessing, setBulkProcessing] = useState(false);

  const queryClient = useQueryClient();
  const { data: drivers, isLoading, error, isFetching, refetch } = useDrivers();
  const approveMutation = useApproveDriver();
  const blockMutation = useBlockDriver();
  const addWhitelistMutation = useAddToWhitelist();
  const addBlacklistMutation = useAddToBlacklist();
  const removeWhitelistMutation = useRemoveFromWhitelist();
  const removeBlacklistMutation = useRemoveFromBlacklist();

  const handleRefresh = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: qk.drivers.all() });
    setLastUpdated(new Date());
  }, [queryClient]);

  // Acao em massa (BulkActions). A selecao sobrevive a troca de filtro de
  // proposito: quem marca 30 e depois filtra por status nao perde a escolha.
  const toggleSelected = useCallback((id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const selectedDrivers = useMemo(
    () => (drivers || []).filter((d) => selectedIds.has(d.id)),
    [drivers, selectedIds],
  );

  // Roda as mutations em sequencia e so limpa a selecao no fim: limpar antes
  // esvaziava `selectedDrivers` no meio e as restantes nunca eram processadas.
  const runBulk = useCallback(
    async (acao: (id: string) => Promise<unknown>, rotulo: string) => {
      const alvos = [...selectedDrivers];
      setBulkProcessing(true);
      const aplicados: DriverWithIncidents[] = [];
      let falhas = 0;
      for (const d of alvos) {
        try {
          await acao(d.id);
          aplicados.push(d);
        } catch {
          falhas += 1;
        }
      }
      setBulkProcessing(false);
      setSelectedIds(new Set());
      if (falhas > 0) {
        toast.warning(
          `${alvos.length - falhas} de ${alvos.length} motorista(s) ${rotulo}; ${falhas} falharam.`,
        );
      } else {
        toast.success(`${alvos.length} motorista(s) ${rotulo}.`);
      }
      // Etapa 152: um lote de 60 motoristas e destrutivo demais para nao ter volta.
      if (aplicados.length > 0) {
        showUndoToast(
          `lote-${aplicados[0].id}-${Date.now()}`,
          `${aplicados.length} motorista(s) ${rotulo}`,
          async () => {
            for (const d of aplicados) await restaurarEstadoMotorista(d);
            await queryClient.invalidateQueries({ queryKey: qk.drivers.all() });
            toast.success(`${aplicados.length} alteração(ões) desfeita(s).`);
          },
          undefined,
          10000,
        );
      }
    },
    [selectedDrivers, queryClient],
  );

  const handleBulkApprove = useCallback(
    () => runBulk((id) => approveMutation.mutateAsync(id), 'aprovado(s)'),
    [runBulk, approveMutation],
  );

  const handleBulkBlock = useCallback(
    (reason: string) =>
      runBulk(
        (id) => blockMutation.mutateAsync({ id, reason: reason || 'Bloqueio em massa' }),
        'bloqueado(s)',
      ),
    [runBulk, blockMutation],
  );

  const handleBulkWhitelist = useCallback(
    (reason: string) =>
      runBulk(
        (id) => addWhitelistMutation.mutateAsync({ id, reason: reason || 'Whitelist em massa' }),
        'adicionado(s) à whitelist',
      ),
    [runBulk, addWhitelistMutation],
  );

  const handleBulkBlacklist = useCallback(
    (reason: string) =>
      runBulk(
        (id) => addBlacklistMutation.mutateAsync({ id, reason: reason || 'Blacklist em massa' }),
        'adicionado(s) à blacklist',
      ),
    [runBulk, addBlacklistMutation],
  );

  const handleBulkExport = useCallback(() => {
    exportToCSV(
      selectedDrivers.map((d) => ({
        id: d.id,
        nome: d.name,
        telefone: d.phone ?? '',
        placa: d.vehiclePlate ?? '',
        status: d.status,
        entregas: d.totalDeliveries,
        concluidas: d.completedDeliveries,
      })),
      'motoristas-selecionados',
    );
  }, [selectedDrivers]);

  // Telefone so entra na busca quando o termo tem numero: quem ve o telefone mascarado
  // acharia todos os motoristas ao procurar um pedaco do texto da mascara.
  const buscaTemNumero = /\d/.test(debouncedSearchQuery);
  const driverSearchKeys = useMemo(
    () => (buscaTemNumero ? ['name', 'phone', 'vehiclePlate'] : ['name', 'vehiclePlate']),
    [buscaTemNumero],
  );
  const driverSearchResults = useFuseSearchWithMatches(
    drivers || [],
    driverSearchKeys,
    debouncedSearchQuery,
  );

  const filteredDrivers = useMemo(() => {
    const driversToFilter = debouncedSearchQuery.trim()
      ? driverSearchResults.map((r) => ({ ...r.item, _matches: r.matches }))
      : drivers || [];
    return driversToFilter.filter((driver) => {
      const matchesStatus = statusFilter === 'ALL' || driver.status === statusFilter;
      const matchesRiskScore =
        driver.riskScore >= advancedFilters.riskScoreRange[0] &&
        driver.riskScore <= advancedFilters.riskScoreRange[1];
      const matchesRating =
        driver.rating >= advancedFilters.ratingRange[0] &&
        driver.rating <= advancedFilters.ratingRange[1];
      const matchesMinDeliveries = driver.totalDeliveries >= advancedFilters.minDeliveries;
      const matchesMaxDeliveries =
        advancedFilters.maxDeliveries === null ||
        driver.totalDeliveries <= advancedFilters.maxDeliveries;
      const matchesVehicle =
        advancedFilters.vehicleTypes.length === 0 ||
        advancedFilters.vehicleTypes.includes(driver.vehicleType);
      const matchesIncidents =
        advancedFilters.hasIncidents === null ||
        (advancedFilters.hasIncidents ? driver.incidentCount > 0 : driver.incidentCount === 0);
      const matchesWhitelist =
        advancedFilters.isWhitelisted === null ||
        advancedFilters.isWhitelisted === driver.whitelisted;
      const matchesBlacklist =
        advancedFilters.isBlacklisted === null ||
        advancedFilters.isBlacklisted === driver.blacklisted;
      return (
        matchesStatus &&
        matchesRiskScore &&
        matchesRating &&
        matchesMinDeliveries &&
        matchesMaxDeliveries &&
        matchesVehicle &&
        matchesIncidents &&
        matchesWhitelist &&
        matchesBlacklist
      );
    });
  }, [drivers, driverSearchResults, debouncedSearchQuery, statusFilter, advancedFilters]);

  // Etapa 90: a lista vem inteira do banco. Renderizar todos os cards de uma vez
  // montava centenas de cards com swipe e tooltip antes de o usuario ver o primeiro.
  const [listaProgressiva, sentinelaRef] = useListaProgressiva(filteredDrivers.length);

  // Quantos filtros avançados saíram do padrão — alimenta o badge do card.
  const activeFilterCount = useMemo(() => {
    const d = defaultFilters;
    let n = 0;
    if (
      advancedFilters.riskScoreRange[0] !== d.riskScoreRange[0] ||
      advancedFilters.riskScoreRange[1] !== d.riskScoreRange[1]
    )
      n++;
    if (
      advancedFilters.ratingRange[0] !== d.ratingRange[0] ||
      advancedFilters.ratingRange[1] !== d.ratingRange[1]
    )
      n++;
    if (advancedFilters.minDeliveries !== d.minDeliveries) n++;
    if (advancedFilters.maxDeliveries !== d.maxDeliveries) n++;
    if (advancedFilters.vehicleTypes.length > 0) n++;
    if (advancedFilters.hasIncidents !== null) n++;
    if (advancedFilters.isWhitelisted !== null) n++;
    if (advancedFilters.isBlacklisted !== null) n++;
    return n;
  }, [advancedFilters]);

  const stats = useMemo(() => buildDriverStats(drivers), [drivers]);

  const { execute: executeWithUndo } = useUndoableAction<string>();

  const handleSwipeApprove = useCallback(
    (driverId: string) => {
      const driver = drivers?.find((d) => d.id === driverId);
      if (!driver) return;
      executeWithUndo({
        action: async () => {
          approveMutation.mutate(driverId);
          return driverId;
        },
        undo: async () => {
          blockMutation.mutate({ id: driverId, reason: 'Aprovação desfeita' });
        },
        description: `Motorista ${driver.name} aprovado`,
      });
    },
    [drivers, approveMutation, blockMutation, executeWithUndo],
  );

  const handleSwipeBlock = useCallback(
    (driverId: string) => {
      const driver = drivers?.find((d) => d.id === driverId);
      if (!driver) return;
      executeWithUndo({
        action: async () => {
          blockMutation.mutate({ id: driverId, reason: 'Bloqueado via swipe' });
          return driverId;
        },
        undo: async () => {
          approveMutation.mutate(driverId);
        },
        description: `Motorista ${driver.name} bloqueado`,
      });
    },
    [drivers, blockMutation, approveMutation, executeWithUndo],
  );

  const handleSwipeWhitelist = useCallback(
    (driverId: string) => {
      const driver = drivers?.find((d) => d.id === driverId);
      if (!driver) return;
      executeWithUndo({
        action: async () => {
          addWhitelistMutation.mutate({ id: driverId, reason: 'Adicionado via swipe' });
          return driverId;
        },
        undo: async () => {
          removeWhitelistMutation.mutate(driverId);
        },
        description: `${driver.name} adicionado à Whitelist`,
      });
    },
    [drivers, addWhitelistMutation, removeWhitelistMutation, executeWithUndo],
  );

  const handleSwipeBlacklist = useCallback(
    (driverId: string) => {
      const driver = drivers?.find((d) => d.id === driverId);
      if (!driver) return;
      executeWithUndo({
        action: async () => {
          addBlacklistMutation.mutate({ id: driverId, reason: 'Adicionado via swipe' });
          return driverId;
        },
        undo: async () => {
          removeBlacklistMutation.mutate(driverId);
        },
        description: `${driver.name} adicionado à Blacklist`,
      });
    },
    [drivers, addBlacklistMutation, removeBlacklistMutation, executeWithUndo],
  );

  const getSwipeActions = useCallback(
    (driver: DriverWithIncidents) => {
      const leftActions: ReturnType<typeof createSwipeAction>[] = [];
      const rightActions: ReturnType<typeof createSwipeAction>[] = [];
      if (driver.status === 'PENDING_APPROVAL') {
        leftActions.push(
          createSwipeAction(
            'approve',
            'Aprovar',
            <ApproveIcon aria-hidden="true" className="w-5 h-5" />,
            'success',
            () => handleSwipeApprove(driver.id),
          ),
        );
        rightActions.push(
          createSwipeAction(
            'block',
            'Bloquear',
            <BlockIcon aria-hidden="true" className="w-5 h-5" />,
            'destructive',
            () => handleSwipeBlock(driver.id),
          ),
        );
      } else if (driver.status === 'APPROVED') {
        leftActions.push(
          createSwipeAction(
            'whitelist',
            'Whitelist',
            <ShieldIcon aria-hidden="true" className="w-5 h-5" />,
            'success',
            () => handleSwipeWhitelist(driver.id),
          ),
        );
        rightActions.push(
          createSwipeAction(
            'blacklist',
            'Blacklist',
            <BlockIcon aria-hidden="true" className="w-5 h-5" />,
            'destructive',
            () => handleSwipeBlacklist(driver.id),
          ),
        );
      } else if (driver.status === 'WHITELIST') {
        rightActions.push(
          createSwipeAction('remove', 'Remover', <TrashIcon aria-hidden="true" className="w-5 h-5" />, 'warning', () =>
            removeWhitelistMutation.mutate(driver.id),
          ),
        );
      } else if (driver.status === 'BLACKLIST') {
        leftActions.push(
          createSwipeAction(
            'remove',
            'Remover',
            <ShieldIcon aria-hidden="true" className="w-5 h-5" />,
            'success',
            () => removeBlacklistMutation.mutate(driver.id),
          ),
        );
      }
      return { leftActions, rightActions };
    },
    [
      handleSwipeApprove,
      handleSwipeBlock,
      handleSwipeWhitelist,
      handleSwipeBlacklist,
      removeWhitelistMutation,
      removeBlacklistMutation,
    ],
  );

  const openDialog = (type: 'whitelist' | 'blacklist' | 'block', driver: DriverWithIncidents) => {
    setDialogType(type);
    setSelectedDriver(driver);
    setReasonText('');
    setDialogOpen(true);
  };

  const handleDialogConfirm = () => {
    if (!selectedDriver) return;
    if (dialogType === 'whitelist')
      addWhitelistMutation.mutate({ id: selectedDriver.id, reason: reasonText });
    else if (dialogType === 'blacklist')
      addBlacklistMutation.mutate({

        id: selectedDriver.id,
        reason: reasonText || 'Sem motivo informado',
      });
    else if (dialogType === 'block')
      blockMutation.mutate({ id: selectedDriver.id, reason: reasonText });
    setDialogOpen(false);
  };

  return {
    searchQuery, setSearchQuery, statusFilter, setStatusFilter,
    dialogOpen, setDialogOpen, profileDriver, setProfileDriver,
    dialogType, selectedDriver, reasonText, setReasonText,
    lastUpdated, isFetching, handleRefresh,
    advancedFilters, setAdvancedFilters, activeFilterCount, stats,
    isLoading, error, refetch,
    selectedIds, setSelectedIds, toggleSelected, filteredDrivers,
    listaProgressiva, sentinelaRef, bulkProcessing,
    handleBulkApprove, handleBulkBlock, handleBulkWhitelist, handleBulkBlacklist,
    handleBulkExport, approveMutation, blockMutation,
    addWhitelistMutation, addBlacklistMutation,
    removeWhitelistMutation, removeBlacklistMutation,
    getSwipeActions, openDialog, handleDialogConfirm,
  };
}

export type DriversPageController = ReturnType<typeof useDriversPageController>;
