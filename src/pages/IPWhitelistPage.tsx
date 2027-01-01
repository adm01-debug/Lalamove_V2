import { useState, useMemo } from 'react';
import { useFuseSearchWithMatches } from '@/hooks/useFuseSearch';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { listIpWhitelist, addIpWhitelist, updateIpWhitelist, removeIpWhitelist, type IPWhitelistEntry } from '@/services/ipWhitelist';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Switch } from '@/components/ui/switch';
import { SearchInputWithHelp } from '@/components/ui/search-help-tooltip';
import { Shield, Plus, Trash2, Globe, Check, X, Network, RefreshCw, Edit2, Upload } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { PermissionGate } from '@/components/auth/PermissionGate';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import { z } from 'zod';
import { ipWhitelistFormSchema, toStoredIp } from '@/lib/ipValidation';
import { AddEditIPDialog, DeleteIPDialog } from './ip-whitelist/IPWhitelistDialogs';
import { ImportIPsDialog } from './ip-whitelist/ImportIPsDialog';
import { ConfirmarDescarte } from '@/components/ui/confirmar-descarte';
import { useBloqueioDeSaida, useDirtyTracker, useGuardDeSaida } from '@/hooks/useDirtyTracker';
import { qk } from '@/lib/queryKeys';
import { QueryState } from '@/components/ui/query-state';

const ipSchema = ipWhitelistFormSchema;

/** Mapa de classes literais por tom — interpolação `bg-${cor}` não gera CSS no Tailwind. */
const STAT_TONES: Record<string, { background: string; text: string }> = {
  primary: { background: 'bg-primary/10', text: 'text-primary' },
  success: { background: 'bg-success/10', text: 'text-success' },
  muted: { background: 'bg-muted-foreground/10', text: 'text-muted-foreground' },
};

export default function IPWhitelistPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<IPWhitelistEntry | null>(null);
  const [formData, setFormData] = useState({ ip_address: '', description: '', cidr_range: '' });
  const [initialFormData, setInitialFormData] = useState({ ip_address: '', description: '', cidr_range: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmarDescarte, setConfirmarDescarte] = useState(false);

  // UX-127: o dialogo de adicionar/editar avisa ao fechar com dado digitado.
  const sujo = useDirtyTracker(formData, initialFormData);
  useGuardDeSaida(sujo && showAddDialog);

  const pedirFechamento = () => {
    if (sujo) {
      setConfirmarDescarte(true);
      return;
    }
    setShowAddDialog(false);
  };

  const descartar = () => {
    setConfirmarDescarte(false);
    setShowAddDialog(false);
    setFormData(initialFormData);
  };

  // Item 278: sair pelo menu com o IP em digitacao tambem pede confirmacao.
  useBloqueioDeSaida(sujo && showAddDialog, descartar);

  const { data: entries, isLoading, refetch, error } = useQuery({
    queryKey: qk.ipWhitelist.all(),
    queryFn: async () => {
      return listIpWhitelist();
    },
  });

  const addMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      await addIpWhitelist({ ip_address: toStoredIp(data.ip_address), description: data.description, cidr_range: data.cidr_range || null, added_by: user?.id });
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: qk.ipWhitelist.all() }); toast.success('IP adicionado à whitelist'); setShowAddDialog(false); resetForm(); },
    onError: (error: Error) => { toast.error(`Erro: ${error.message}`); },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<IPWhitelistEntry> }) => {
      await updateIpWhitelist(id, data);
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: qk.ipWhitelist.all() }); toast.success('IP atualizado'); },
    onError: (error: Error) => { toast.error(`Erro: ${error.message}`); },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await removeIpWhitelist(id);
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: qk.ipWhitelist.all() }); toast.success('IP removido'); setShowDeleteDialog(false); setSelectedEntry(null); },
    onError: (error: Error) => { toast.error(`Erro: ${error.message}`); },
  });

  const resetForm = () => {
    const vazio = { ip_address: '', description: '', cidr_range: '' };
    setFormData(vazio);
    setInitialFormData(vazio);
    setErrors({});
    setSelectedEntry(null);
  };

  const handleSubmit = () => {
    try {
      ipSchema.parse(formData);
      setErrors({});
      if (selectedEntry) {
        // Etapa 191: o dialogo so fecha quando o update confirma; fechar antes
        // descartava o digitado se a rede falhasse.
        updateMutation.mutate(
          { id: selectedEntry.id, data: { ip_address: toStoredIp(formData.ip_address), description: formData.description, cidr_range: formData.cidr_range || null } },
          { onSuccess: () => { setShowAddDialog(false); resetForm(); } },
        );
      } else { addMutation.mutate(formData); }
    } catch (error) {
      if (error instanceof z.ZodError) {
        const fieldErrors: Record<string, string> = {};
        error.issues.forEach(err => { if (err.path[0]) fieldErrors[err.path[0] as string] = err.message; });
        setErrors(fieldErrors);
      }
    }
  };

  const handleEdit = (entry: IPWhitelistEntry) => {
    const atual = { ip_address: entry.ip_address, description: entry.description, cidr_range: entry.cidr_range || '' };
    setSelectedEntry(entry);
    setFormData(atual);
    setInitialFormData(atual);
    setShowAddDialog(true);
  };
  const handleToggleActive = (entry: IPWhitelistEntry) => { updateMutation.mutate({ id: entry.id, data: { is_active: !entry.is_active } }); };

  const entrySearchKeys = useMemo(() => ['ip_address', 'description'], []);
  const entrySearchResults = useFuseSearchWithMatches(entries || [], entrySearchKeys, searchTerm);
  const filteredEntries = searchTerm.trim() ? entrySearchResults.map(r => ({ ...r.item, _matches: r.matches })) : (entries || []);
  const activeCount = entries?.filter(e => e.is_active).length || 0;
  const inactiveCount = entries?.filter(e => !e.is_active).length || 0;

  if (isLoading) {
    return (
      <div className="container mx-auto p-6 space-y-6">
        <QueryState isLoading loadingText="Carregando whitelist de IPs..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto p-6 space-y-6">
        <Card>
          <CardContent className="p-6">
            <QueryState
              isError
              error={error}
              onRetry={() => { void refetch(); }}
              errorText="Não foi possível carregar a whitelist de IPs"
            />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <PermissionGate permission="security.manage" showLocked>
      <div className="container mx-auto p-6 space-y-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-3xl font-bold flex items-center gap-3">
              <div className="p-2 rounded-xl bg-success/10 border border-success/20"><Shield aria-hidden="true" className="h-6 w-6 text-success" /></div>
              IP Whitelist
            </h2>
            <p className="text-muted-foreground mt-1">Gerencie a lista de IPs de operação (aplicada ao criar e ao avaliar entregas)</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => refetch()}><RefreshCw aria-hidden="true" className="h-4 w-4 mr-2" />Atualizar</Button>
            <Button variant="outline" onClick={() => setShowImportDialog(true)}><Upload aria-hidden="true" className="h-4 w-4 mr-2" />Importar CSV</Button>
            <Button onClick={() => { resetForm(); setShowAddDialog(true); }}><Plus aria-hidden="true" className="h-4 w-4 mr-2" />Adicionar IP</Button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { icon: Network, label: 'Total de IPs', value: entries?.length || 0, color: 'primary' },
            { icon: Check, label: 'Ativos', value: activeCount, color: 'success' },
            { icon: X, label: 'Inativos', value: inactiveCount, color: 'muted' },
          ].map(stat => {
            // Classes literais: o Tailwind não gera `bg-${cor}` montada em tempo de execução.
            const tone = STAT_TONES[stat.color] ?? STAT_TONES.primary;
            return (
            <Card key={stat.label}>
              <CardContent className="pt-6">
                <div className="flex items-center gap-4">
                  <div className={cn("p-3 rounded-xl", tone.background)}><stat.icon className={cn("h-6 w-6", tone.text)} /></div>
                  <div>
                    <p className="text-sm text-muted-foreground">{stat.label}</p>
                    <p className={cn("text-2xl font-bold", tone.text)}>{stat.value}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            );
          })}
        </div>

        <Card><CardContent className="pt-6"><SearchInputWithHelp value={searchTerm} onChange={setSearchTerm} placeholder="Buscar por IP ou descrição..." /></CardContent></Card>

        <Card>
          <CardHeader><CardTitle>IPs na Whitelist</CardTitle><CardDescription>IPs de operação cadastrados; esta lista ainda não é consultada pelo sistema para liberar ou negar acesso</CardDescription></CardHeader>
          <CardContent>
            <div className="space-y-3">
              <AnimatePresence mode="popLayout">
                {filteredEntries.length === 0 ? (
                  <div className="text-center py-12"><Globe aria-hidden="true" className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" /><p className="text-muted-foreground">{searchTerm ? 'Nenhum IP encontrado' : 'Nenhum IP na whitelist'}</p></div>
                ) : filteredEntries.map((entry, index) => (
                  <motion.div key={entry.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ delay: index * 0.05 }}
                    className={cn("flex items-center justify-between p-4 rounded-lg border transition-colors", entry.is_active ? "bg-success/5 border-success/20" : "bg-muted/30 border-border")}
                  >
                    <div className="flex items-center gap-4">
                      <div className={cn("p-2 rounded-lg", entry.is_active ? "bg-success/10" : "bg-muted")}>
                        <Globe aria-hidden="true" className={cn("h-5 w-5", entry.is_active ? "text-success" : "text-muted-foreground")} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <code className="font-mono font-semibold text-foreground">{entry.ip_address}</code>
                          {entry.cidr_range && <Badge variant="outline" className="text-xs">CIDR: {entry.cidr_range}</Badge>}
                          <Badge variant={entry.is_active ? "default" : "secondary"} className={cn(entry.is_active && "bg-success hover:bg-success/90")}>{entry.is_active ? 'Ativo' : 'Inativo'}</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mt-0.5">{entry.description}</p>
                        <p className="text-xs text-muted-foreground mt-1">Adicionado em {new Date(entry.created_at).toLocaleDateString('pt-BR')}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch checked={entry.is_active} onCheckedChange={() => handleToggleActive(entry)} />
                      <IconButton variant="ghost" label="Editar entrada" className="min-h-11 min-w-11 md:h-10 md:w-10" onClick={() => handleEdit(entry)} icon={<Edit2 aria-hidden="true" className="h-4 w-4" />} />
                      <IconButton variant="ghost" label="Excluir entrada" className="text-destructive hover:text-destructive min-h-11 min-w-11 md:h-10 md:w-10" onClick={() => { setSelectedEntry(entry); setShowDeleteDialog(true); }} icon={<Trash2 aria-hidden="true" className="h-4 w-4" />} />
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </CardContent>
        </Card>

        <AddEditIPDialog open={showAddDialog} onOpenChange={(aberto) => (aberto ? setShowAddDialog(true) : pedirFechamento())} formData={formData} setFormData={setFormData} errors={errors} isEditing={!!selectedEntry} isPending={addMutation.isPending || updateMutation.isPending} onSubmit={handleSubmit} onReset={resetForm} />
        <ConfirmarDescarte
          open={confirmarDescarte}
          onOpenChange={setConfirmarDescarte}
          onDescartar={descartar}
        />
        <ImportIPsDialog open={showImportDialog} onOpenChange={setShowImportDialog} />
        <DeleteIPDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog} ipAddress={selectedEntry?.ip_address} isPending={deleteMutation.isPending} onConfirm={() => selectedEntry && deleteMutation.mutate(selectedEntry.id)} />
      </div>
    </PermissionGate>
  );
}
