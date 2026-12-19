import { useState, useEffect, useId } from 'react';
import { logger } from '@/utils/logger';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DataErrorBanner } from '@/components/ui/data-error-banner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { User, Mail, Shield, Calendar, Activity, Crown, Clock, CheckCircle2, Save, Edit2, X, Loader2, Monitor, Smartphone, Trash2 } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { usePermissions, type AppRole } from '@/hooks/usePermissions';
import { useAuthLogs } from '@/hooks/useAuthLogs';
import { useUserDevices } from '@/hooks/useUserDevices';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { supabase } from '@/integrations/supabase/client';
import { getDisplayName } from '@/lib/user-display';
import { toast } from 'sonner';
import { useFocusOnMount } from '@/hooks/useFocusOnMount';
import { AchievementsGallery } from './profile/AchievementsGallery';

const ROLE_LABELS: Record<AppRole, string> = {
  admin: 'Administrador',
  manager: 'Gerente',
  operator: 'Operador',
  viewer: 'Visualizador',
};

function formatDateTime(value?: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function ProfilePage() {
  const { user } = useAuth();
  const userId = user?.id ?? '6758071f-faa3-4c17-9e2d-b1f1ee492608';
  const userEmail = user?.email ?? 'ti@promobrindes.com.br';

  const { userRoles, userPermissions, isLoading: permissionsLoading } = usePermissions();
  const { stats: authStats } = useAuthLogs({ limit: 100 });
  const { devices, isLoading: devicesLoading, isError: devicesError, refetch: refetchDevices, trustDevice, removeDevice, renameDevice, isRemoving, isRenaming } = useUserDevices();

  // Etapa 245: renomear pergunta o nome num dialogo; antes o botao gravava
  // "<SO> (<navegador>)" direto, sem o usuario digitar nada.
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const renameInputId = useId();
  const nameInputRef = useFocusOnMount<HTMLInputElement>();
  const renameInputRef = useFocusOnMount<HTMLInputElement>();

  const confirmRename = () => {
    if (!renaming) return;
    const nome = renaming.name.trim();
    if (!nome) return;
    renameDevice({ deviceId: renaming.id, name: nome }, { onSuccess: () => setRenaming(null) });
  };

  // Nome de exibição vem de user_metadata (full_name ou name) ou fallback do email
  const initialName = getDisplayName(user) ?? userEmail.split('@')[0];

  const nameInputId = useId();
  const [displayName, setDisplayName] = useState<string>(initialName);
  const [editName, setEditName] = useState<string>(initialName);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const nameErrorId = `${nameInputId}-error`;

  // Reage a mudanças no user (ex: após salvar)
  useEffect(() => {
    const current = getDisplayName(user) ?? userEmail.split('@')[0];
    setDisplayName(current);
    setEditName(current);
  }, [user?.user_metadata?.full_name, user?.user_metadata?.name, userEmail]);

  const handleEdit = () => {
    setEditName(displayName);
    setIsEditing(true);
  };

  const handleCancel = () => {
    setEditName(displayName);
    setNameError(null);
    setIsEditing(false);
  };

  const handleSave = async () => {
    const trimmedName = editName.trim();
    if (!trimmedName) {
      setNameError('O nome não pode estar vazio');
      return;
    }
    setNameError(null);
    if (trimmedName === displayName) {
      setIsEditing(false);
      return;
    }

    setIsSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({
        data: { full_name: trimmedName, name: trimmedName },
      });

      if (error) throw error;

      setDisplayName(trimmedName);
      setIsEditing(false);
      toast.success('Nome atualizado com sucesso!', {
        description: 'O nome foi salvo e aparecerá em toda a aplicação.',
      });

      // Recarrega a sessão para garantir que o user_metadata está atualizado
      await supabase.auth.refreshSession();
    } catch (err) {
      const error = err as Error;
      toast.error(`Erro ao atualizar nome: ${error.message}`);
      logger.error('Erro ao atualizar nome:', error);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center gap-4">
        <div className="p-3 rounded-xl bg-gradient-to-br from-primary to-accent">
          <User aria-hidden="true" className="w-6 h-6 text-white" />
        </div>
        <div>
          <PageHeader titulo="Meu Perfil" descricao="Informações da sua conta e permissões" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User aria-hidden="true" className="w-5 h-5" />
              Informações da Conta
            </CardTitle>
            <CardDescription>Seus dados de identificação no sistema</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Campo Nome - editável */}
            <div className="p-3 rounded-lg bg-secondary/30">
              <div className="flex items-start gap-3">
                <User aria-hidden="true" className="w-4 h-4 mt-2 text-muted-foreground shrink-0" />
                <div className="flex-1 min-w-0">
                  <label htmlFor={nameInputId} className="text-xs text-muted-foreground">Nome de exibição</label>
                  {isEditing ? (
                    <div className="flex items-center gap-2 mt-1">
                      <Input
                        id={nameInputId}
                        value={editName}
                        onChange={(e) => {
                          setEditName(e.target.value);
                          if (nameError) setNameError(null);
                        }}
                        aria-invalid={Boolean(nameError)}
                        aria-describedby={nameError ? nameErrorId : undefined}
                        disabled={isSaving}
                        maxLength={80}
                        ref={nameInputRef}
                        placeholder="Digite seu nome"
                        className="h-9"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !isSaving) handleSave();
                          if (e.key === 'Escape' && !isSaving) handleCancel();
                        }}
                      />
                      <Button
                        size="sm"
                        onClick={handleSave}
                        disabled={isSaving}
                        className="h-9 px-3"
                        aria-label="Salvar nome"
                      >
                        {isSaving ? (
                          <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin" />
                        ) : (
                          <Save aria-hidden="true" className="w-4 h-4" />
                        )}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={handleCancel}
                        disabled={isSaving}
                        className="h-9 px-3"
                        aria-label="Cancelar edição"
                      >
                        <X aria-hidden="true" className="w-4 h-4" />
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 mt-1">
                      <p title={displayName} className="text-sm font-medium truncate">{displayName}</p>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={handleEdit}
                        className="h-7 px-2"
                        aria-label="Editar nome"
                      >
                        <Edit2 aria-hidden="true" className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  )}
                  {nameError && (
                    <p id={nameErrorId} role="alert" className="mt-1 text-xs text-destructive">
                      {nameError}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-lg bg-secondary/30">
              <Mail aria-hidden="true" className="w-4 h-4 mt-0.5 text-muted-foreground" />
              <div className="flex-1">
                <p className="text-xs text-muted-foreground">Email</p>
                <p className="font-mono text-sm">{userEmail}</p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-lg bg-secondary/30">
              <Shield aria-hidden="true" className="w-4 h-4 mt-0.5 text-muted-foreground" />
              <div className="flex-1">
                <p className="text-xs text-muted-foreground">ID do Usuário</p>
                <p className="font-mono text-xs text-muted-foreground break-all">{userId}</p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-lg bg-secondary/30">
              <Calendar aria-hidden="true" className="w-4 h-4 mt-0.5 text-muted-foreground" />
              <div className="flex-1">
                <p className="text-xs text-muted-foreground">Conta criada em</p>
                <p className="text-sm">{formatDateTime(user?.created_at)}</p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-lg bg-secondary/30">
              <Clock aria-hidden="true" className="w-4 h-4 mt-0.5 text-muted-foreground" />
              <div className="flex-1">
                <p className="text-xs text-muted-foreground">Último acesso</p>
                <p className="text-sm">{formatDateTime(user?.last_sign_in_at)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Crown aria-hidden="true" className="w-5 h-5 text-warning" />
              Suas Roles
            </CardTitle>
            <CardDescription>Permissões atribuídas</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              {permissionsLoading ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin" />
                  Carregando permissões...
                </div>
              ) : userRoles && userRoles.length > 0 ? (
                userRoles.map((role) => (
                  <Badge key={role.id} variant="default" className="w-full justify-center py-2">
                    <Crown aria-hidden="true" className="w-3 h-3 mr-1" />
                    {ROLE_LABELS[role.role] ?? role.role}
                  </Badge>
                ))
              ) : (
                <Badge variant="secondary" className="w-full justify-center py-2">
                  Nenhuma role atribuída
                </Badge>
              )}
            </div>

            <div className="pt-4 border-t border-border/50">
              <div className="flex items-center gap-2 text-sm">
                <Activity aria-hidden="true" className="w-4 h-4 text-primary" />
                <span className="text-muted-foreground">Permissões ativas:</span>
                <span className="font-bold text-primary">
                  {permissionsLoading ? '…' : (userPermissions?.length ?? 0)}
                </span>
              </div>
            </div>

            {!permissionsLoading && userRoles?.some((r) => r.role === 'admin') && (
              <div className="p-3 rounded-lg bg-warning/10 border border-warning/20">
                <div className="flex items-center gap-2">
                  <Crown aria-hidden="true" className="w-4 h-4 text-warning" />
                  <p className="text-xs font-medium text-warning">Acesso Total</p>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Você tem acesso completo ao sistema.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity aria-hidden="true" className="w-5 h-5" />
            Atividade da Conta
          </CardTitle>
          <CardDescription>Estatísticas de uso e engajamento</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-lg bg-gradient-to-br from-primary/10 to-primary/5 border border-primary/20">
              <div className="flex items-center gap-2 mb-2">
                <Activity aria-hidden="true" className="w-4 h-4 text-primary" />
                <p className="text-xs text-muted-foreground">Total de Logins</p>
              </div>
              <p className="text-2xl font-bold text-primary">{authStats.total}</p>
            </div>

            <div className="p-4 rounded-lg bg-gradient-to-br from-success/10 to-success/5 border border-success/20">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle2 aria-hidden="true" className="w-4 h-4 text-success" />
                <p className="text-xs text-muted-foreground">Status</p>
              </div>
              <p className="text-2xl font-bold text-success">
                {authStats.failed > 0 ? `${authStats.failed} falha(s)` : 'Sem falhas'}
              </p>
            </div>

            <div className="p-4 rounded-lg bg-gradient-to-br from-warning/10 to-warning/5 border border-warning/20">
              <div className="flex items-center gap-2 mb-2">
                <Shield aria-hidden="true" className="w-4 h-4 text-warning" />
                <p className="text-xs text-muted-foreground">Permissões</p>
              </div>
              <p className="text-2xl font-bold text-warning">
                {permissionsLoading ? '…' : (userPermissions?.length ?? 0)}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <AchievementsGallery />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Monitor aria-hidden="true" className="w-5 h-5" />
            Dispositivos
          </CardTitle>
          <CardDescription>
            Navegadores e aparelhos que acessaram sua conta
          </CardDescription>
        </CardHeader>
        <CardContent>
          {devicesLoading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin" />
              Carregando dispositivos...
            </div>
          ) : devicesError ? (
            <DataErrorBanner
              message="Não foi possível carregar seus dispositivos."
              onRetry={() => refetchDevices()}
            />
          ) : devices.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhum dispositivo registrado até agora.
            </p>
          ) : (
            <div className="space-y-3">
              {devices.map((device) => (
                <div
                  key={device.id}
                  className="flex flex-wrap items-center gap-3 p-3 rounded-lg bg-secondary/30"
                >
                  <div className="p-2 rounded-lg bg-background/60">
                    {device.os === 'Windows' || device.os === 'Linux' || device.os === 'macOS' ? (
                      <Monitor aria-hidden="true" className="w-4 h-4 text-muted-foreground" />
                    ) : (
                      <Smartphone aria-hidden="true" className="w-4 h-4 text-muted-foreground" />
                    )}
                  </div>
                  <div className="flex-1 min-w-[12rem]">
                    <p className="text-sm font-medium truncate">
                      {device.device_name || device.browser || 'Dispositivo desconhecido'}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {[device.os, device.browser, device.ip_address].filter(Boolean).join(' · ')}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Visto por último em {formatDateTime(device.last_seen_at)}
                    </p>
                  </div>
                  {device.is_trusted ? (
                    <Badge variant="success" className="gap-1">
                      <CheckCircle2 aria-hidden="true" className="w-3 h-3" />
                      Confiável
                    </Badge>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => trustDevice(device.id)}
                    >
                      <Shield aria-hidden="true" className="w-3.5 h-3.5 mr-1" />
                      Confiar
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={isRenaming}
                    onClick={() => setRenaming({ id: device.id, name: device.device_name ?? '' })}
                    aria-label={`Renomear dispositivo ${device.device_name || device.browser || ''}`.trim()}
                  >
                    <Edit2 aria-hidden="true" className="w-3.5 h-3.5" />
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:text-destructive"
                        disabled={isRemoving}
                        aria-label={`Remover dispositivo ${device.device_name || device.browser || ''}`.trim()}
                      >
                        <Trash2 aria-hidden="true" className="w-3.5 h-3.5" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Remover este dispositivo?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Ele voltará a ser tratado como novo no próximo acesso.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => removeDevice(device.id)}
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                          Remover
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={renaming !== null} onOpenChange={(aberto) => { if (!aberto) setRenaming(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Renomear dispositivo</DialogTitle>
            <DialogDescription>
              Dê um nome que ajude a reconhecer este aparelho na lista de confiança.
            </DialogDescription>
          </DialogHeader>
          <Input
            id={renameInputId}
            aria-label="Novo nome do dispositivo"
            aria-describedby={`${renameInputId}-hint`}
            value={renaming?.name ?? ''}
            onChange={(e) => setRenaming((atual) => (atual ? { ...atual, name: e.target.value } : atual))}
            onKeyDown={(e) => { if (e.key === 'Enter' && !isRenaming) confirmRename(); }}
            disabled={isRenaming}
            maxLength={80}
            ref={renameInputRef}
            placeholder="Ex.: Notebook da operação"
          />
          <p id={`${renameInputId}-hint`} className="text-xs text-muted-foreground">
            Até 80 caracteres. Enter salva, Esc fecha.
          </p>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRenaming(null)} disabled={isRenaming}>
              Cancelar
            </Button>
            <Button onClick={confirmRename} disabled={isRenaming || !renaming?.name.trim()}>
              {isRenaming ? <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin" /> : 'Salvar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default ProfilePage;
