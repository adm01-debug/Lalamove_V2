import { useId } from 'react';
import { Check, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { AppRole } from '@/hooks/usePermissions';
import { knownUserIds, shortUserId, validateUserIdentifier } from '@/lib/roleAssignment';
import { roleConfig } from './roleConfig';

export type NovoUsuario = { userId: string; role: AppRole; notes: string };

export function AddUserDialog({
  open,
  onOpenChange,
  newUserData,
  setNewUserData,
  userIdError,
  setUserIdError,
  identificadoresConhecidos,
  allUserRoles,
  onAssign,
  isUpdating,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  newUserData: NovoUsuario;
  setNewUserData: (data: NovoUsuario) => void;
  userIdError: string | null;
  setUserIdError: (erro: string | null) => void;
  identificadoresConhecidos: string[];
  allUserRoles: Array<{ user_id?: string | null }> | undefined;
  onAssign: () => void;
  isUpdating: boolean;
}) {
  const addUserUid = useId();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Atribuir Role a Usuário</DialogTitle>
          <DialogDescription>Selecione o usuário e a role que deseja atribuir</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="novo-usuario-id">ID ou e-mail do usuario</Label>
            <Input
              id="novo-usuario-id"
              placeholder="UUID ou e-mail cadastrado"
              value={newUserData.userId}
              aria-invalid={Boolean(userIdError)}
              aria-describedby="novo-usuario-erro"
              onChange={(e) => {
                const valor = e.target.value;
                setNewUserData({ ...newUserData, userId: valor });
                setUserIdError(
                  valor.trim()
                    ? validateUserIdentifier(
                        valor,
                        knownUserIds(
                          allUserRoles as Array<{ user_id?: string | null }> | undefined,
                        ),
                      )
                    : null,
                );
              }}
            />
            {userIdError ? (
              <p id="novo-usuario-erro" className="text-xs text-destructive" role="alert">
                {userIdError}
              </p>
            ) : (
              <p id="novo-usuario-erro" className="text-xs text-muted-foreground">
                O ID e o codigo unico da pessoa. Copie de "Usuarios" para nao dar acesso a pessoa
                errada.
              </p>
            )}
            {identificadoresConhecidos.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-1">
                {identificadoresConhecidos.slice(0, 8).map((id) => (
                  <Button
                    key={id}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-6 px-2 text-xs font-mono"
                    title={id}
                    onClick={() => {
                      setNewUserData({ ...newUserData, userId: id });
                      setUserIdError(null);
                    }}
                  >
                    {shortUserId(id, 8)}
                  </Button>
                ))}
              </div>
            )}
          </div>
          <div className="space-y-2">
            <Label id={`${addUserUid}-role`}>Role</Label>
            <Select
              value={newUserData.role}
              onValueChange={(value: AppRole) => setNewUserData({ ...newUserData, role: value })}
            >
              <SelectTrigger aria-labelledby={`${addUserUid}-role`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(roleConfig).map(([role, cfg]) => (
                  <SelectItem key={role} value={role}>
                    <div className="flex items-center gap-2">
                      <cfg.icon className={`h-4 w-4 ${cfg.color}`} />
                      {cfg.label}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${addUserUid}-notes`}>Notas (opcional)</Label>
            <Textarea
              id={`${addUserUid}-notes`}
              placeholder="Motivo ou observações..."
              value={newUserData.notes}
              onChange={(e) => setNewUserData({ ...newUserData, notes: e.target.value })}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            <X aria-hidden="true" className="mr-2 h-4 w-4" />
            Cancelar
          </Button>
          <Button
            onClick={onAssign}
            disabled={!newUserData.userId.trim() || Boolean(userIdError) || isUpdating}
          >
            {isUpdating ? (
              <Loader2 aria-hidden="true" className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Check aria-hidden="true" className="mr-2 h-4 w-4" />
            )}
            Atribuir
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
