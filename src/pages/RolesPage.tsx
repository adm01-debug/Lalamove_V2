import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Shield,
  Users,
  Plus,
  Search,
  MoreVertical,
  Trash2,
  Clock,
  Check,
  X,
  Loader2,
} from 'lucide-react';
import { useFuseSearchWithMatches } from '@/hooks/useFuseSearch';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

import { useRole } from '@/hooks/useRole';
import { usePermissions, type AppRole } from '@/hooks/usePermissions';
import { useSearchParamsState } from '@/hooks/useSearchParamsState';
import { PermissionGate } from '@/components/auth/PermissionGate';
import { QueryState } from '@/components/ui/query-state';

import {
  knownUserIds,
  normalizeUserId,
  shortUserId,
  validateUserIdentifier,
} from '@/lib/roleAssignment';
import { roleConfig } from './roles/roleConfig';
import { RoleStatsCards } from './roles/RoleStatsCards';
import { RoleHierarchyCard } from './roles/RoleHierarchyCard';
import { AddUserDialog } from './roles/AddUserDialog';
import { RevokeRoleDialog } from './roles/RevokeRoleDialog';

export default function RolesPage() {
  // UX-154: a aba aberta vive na URL (`?aba=`), para o F5 e o link copiado
  // reabrirem a mesma secao em vez de voltar sempre para a primeira.
  const [aba, setAba] = useSearchParamsState<string>('aba', 'users', ['users', 'permissions'] as const);

  const {
    rolesSummary,
    roleStats,
    allUserRoles,
    updateUserRole,
    isUpdating,
    isLoading,
    isError,
    error,
    refetch,
  } = useRole();
  const { allPermissions, rolePermissions } = usePermissions();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRole, setSelectedRole] = useState<AppRole>('admin');
  const [showAddUserDialog, setShowAddUserDialog] = useState(false);
  const [newUserData, setNewUserData] = useState({
    userId: '',
    role: 'viewer' as AppRole,
    notes: '',
  });
  // Etapa 136 (M-057): o campo mostra o erro assim que a pessoa digita, e a
  // confirmacao guarda os dados para exibir o resumo antes de revogar.
  const [userIdError, setUserIdError] = useState<string | null>(null);
  const [pendingRevoke, setPendingRevoke] = useState<{
    userId: string;
    role: AppRole;
    roleLabel: string;
  } | null>(null);
  const handleAssignRole = () => {
    const idsConhecidos = knownUserIds(
      allUserRoles as Array<{ user_id?: string | null }> | undefined,
    );
    const erro = validateUserIdentifier(newUserData.userId, idsConhecidos);
    if (erro) {
      setUserIdError(erro);
      return;
    }
    const userId = normalizeUserId(newUserData.userId);

    updateUserRole({
      userId,
      role: newUserData.role,
      action: 'assign',
      notes: newUserData.notes || undefined,
    });

    setShowAddUserDialog(false);
    setUserIdError(null);
    setNewUserData({ userId: '', role: 'viewer', notes: '' });
  };

  const handleRevokeRole = (userId: string, role: AppRole, roleLabel: string) => {
    setPendingRevoke({ userId, role, roleLabel });
  };

  const confirmRevokeRole = () => {
    if (!pendingRevoke) return;
    updateUserRole({ userId: pendingRevoke.userId, role: pendingRevoke.role, action: 'revoke' });
    setPendingRevoke(null);
  };

  const currentRoleData = rolesSummary.find((r) => r.role === selectedRole);

  // Fuzzy search with Fuse.js for users - with match highlighting
  const userSearchKeys = useMemo(() => ['user_id'], []);
  const userSearchResults = useFuseSearchWithMatches(
    currentRoleData?.users || [],
    userSearchKeys,
    searchTerm,
  );
  const displayedUsers = searchTerm.trim()
    ? userSearchResults.map((r) => ({ ...r.item, _matches: r.matches }))
    : currentRoleData?.users || [];

  const identificadoresConhecidos = useMemo(
    () => knownUserIds(allUserRoles as Array<{ user_id?: string | null }> | undefined),
    [allUserRoles],
  );

  const config = roleConfig[selectedRole];
  const Icon = config.icon;

  // Etapa 285 (M-147): cruza `permissions` com `role_permissions` do papel
  // selecionado. Antes o filtro era `() => true` e a aba mostrava tudo como
  // concedido, inclusive o que um Visualizador não pode fazer.
  const grantedPermissionIds = useMemo(
    () =>
      new Set(
        (rolePermissions || [])
          .filter((rp) => rp.role === selectedRole)
          .map((rp) => rp.permission_id)
          .filter((id): id is string => !!id),
      ),
    [rolePermissions, selectedRole],
  );

  // Agrupar permissões por módulo — todas aparecem; a não concedida fica apagada.
  const permissionsByModule = allPermissions?.reduce(
    (acc, perm) => {
      if (!acc[perm.module]) acc[perm.module] = [];
      acc[perm.module].push(perm);
      return acc;
    },
    {} as Record<string, typeof allPermissions>,
  );

  if (isError) {
    return <QueryState isError error={error} onRetry={refetch} />;
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[50vh]">
        <Loader2 aria-hidden="true" className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <PermissionGate permission="users.roles" showLocked>
      <div className="container mx-auto p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold">Gerenciamento de Roles</h2>
            <p className="text-muted-foreground">
              Configure permissões e atribua roles aos usuários
            </p>
          </div>
          <Button onClick={() => setShowAddUserDialog(true)}>
            <Plus aria-hidden="true" className="mr-2 h-4 w-4" />
            Atribuir Role
          </Button>
        </div>

        {/* Stats Cards */}
        <RoleStatsCards
          roleStats={roleStats}
          selectedRole={selectedRole}
          onSelect={setSelectedRole}
        />

        {/* Main Content */}
        <div className="grid md:grid-cols-3 gap-6">
          {/* Role Details */}
          <Card className="glass-card md:col-span-2">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg bg-muted ${config.color}`}>
                  <Icon className="h-6 w-6" />
                </div>
                <div>
                  <CardTitle>{config.label}</CardTitle>
                  <CardDescription>{config.description}</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <Tabs value={aba} onValueChange={setAba}>
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="users">
                    Usuários ({currentRoleData?.users.length || 0})
                  </TabsTrigger>
                  <TabsTrigger value="permissions">Permissões</TabsTrigger>
                </TabsList>

                <TabsContent value="users" className="space-y-4 mt-4">
                  <div className="relative">
                    <Search aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Buscar usuário..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10"
                    />
                  </div>

                  <div className="space-y-2 max-h-[400px] overflow-y-auto">
                    <AnimatePresence>
                      {displayedUsers.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                          <Users aria-hidden="true" className="h-12 w-12 mx-auto mb-4 opacity-50" />
                          <p>
                            {searchTerm.trim()
                              ? 'Nenhum usuário encontrado'
                              : 'Nenhum usuário com esta role'}
                          </p>
                        </div>
                      ) : (
                        displayedUsers.map((userRole) => (
                          <motion.div
                            key={userRole.id}
                            initial={{ opacity: 0, y: -10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border border-border/50"
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                                <Users aria-hidden="true" className="h-5 w-5 text-primary" />
                              </div>
                              <div>
                                <p className="font-medium text-sm" title={userRole.user_id}>
                                  {shortUserId(userRole.user_id)}
                                </p>
                                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                  <Clock aria-hidden="true" className="h-3 w-3" />
                                  {formatDistanceToNow(new Date(userRole.assigned_at), {
                                    addSuffix: true,
                                    locale: ptBR,
                                  })}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge variant={userRole.is_active ? 'default' : 'secondary'}>
                                {userRole.is_active ? 'Ativo' : 'Inativo'}
                              </Badge>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    aria-label="Mais ações do usuário"
                                    variant="ghost"
                                    size="icon"
                                  >
                                    <MoreVertical aria-hidden="true" className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem
                                    className="text-destructive"
                                    onClick={() =>
                                      handleRevokeRole(
                                        userRole.user_id,
                                        selectedRole,
                                        roleConfig[selectedRole].label,
                                      )
                                    }
                                  >
                                    <Trash2 aria-hidden="true" className="mr-2 h-4 w-4" />
                                    Revogar Role
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </motion.div>
                        ))
                      )}
                    </AnimatePresence>
                  </div>
                </TabsContent>

                <TabsContent value="permissions" className="mt-4">
                  <p className="text-xs text-muted-foreground mb-3">
                    Permissões do papel <span className="font-medium">{config.label}</span> — as
                    apagadas ainda não estão concedidas. Gerenciamento em{' '}
                    <Link to="/permissions" className="underline">
                      Permissões
                    </Link>
                    .
                  </p>
                  <div className="space-y-4 max-h-[400px] overflow-y-auto">
                    {permissionsByModule &&
                      Object.entries(permissionsByModule).map(([module, perms]) => (
                        <div key={module} className="space-y-2">
                          <h4 className="text-sm font-medium capitalize flex items-center gap-2">
                            <Shield aria-hidden="true" className="h-4 w-4 text-primary" />
                            {module}
                          </h4>
                          <div className="grid grid-cols-2 gap-2 pl-6">
                            {perms?.map((perm) => {
                              const concedida = grantedPermissionIds.has(perm.id);
                              return (
                                <div
                                  key={perm.id}
                                  className={cn(
                                    'flex items-center gap-2 text-sm p-2 rounded bg-muted/50',
                                    !concedida && 'opacity-50',
                                  )}
                                  data-testid={`perm-${perm.id}`}
                                  data-concedida={concedida ? 'sim' : 'nao'}
                                  title={`${perm.description || perm.name}: ${concedida ? 'concedida' : 'não concedida'}`}
                                >
                                  {concedida ? (
                                    <Check
                                      className="h-4 w-4 shrink-0 text-success"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <X
                                      className="h-4 w-4 shrink-0 text-muted-foreground"
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span
                                    className={cn(
                                      'text-muted-foreground',
                                      !concedida && 'line-through decoration-muted-foreground/40',
                                    )}
                                  >
                                    {perm.description || perm.name}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                  </div>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>

          <RoleHierarchyCard selectedRole={selectedRole} onSelect={setSelectedRole} />
        </div>

        {/* Add User Dialog */}
        <AddUserDialog
          open={showAddUserDialog}
          onOpenChange={setShowAddUserDialog}
          newUserData={newUserData}
          setNewUserData={setNewUserData}
          userIdError={userIdError}
          setUserIdError={setUserIdError}
          identificadoresConhecidos={identificadoresConhecidos}
          allUserRoles={allUserRoles as Array<{ user_id?: string | null }> | undefined}
          onAssign={handleAssignRole}
          isUpdating={isUpdating}
        />

        {/* Etapa 136 (M-057): revogar nao acontece mais no primeiro clique. */}
        <RevokeRoleDialog
          pendingRevoke={pendingRevoke}
          onOpenChange={(open) => {
            if (!open) setPendingRevoke(null);
          }}
          onConfirm={confirmRevokeRole}
        />
      </div>
    </PermissionGate>
  );
}
