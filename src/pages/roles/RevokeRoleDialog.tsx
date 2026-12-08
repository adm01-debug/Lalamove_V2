import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import type { AppRole } from '@/hooks/usePermissions';
import { revokeSummary } from '@/lib/roleAssignment';

export function RevokeRoleDialog({
  pendingRevoke,
  onOpenChange,
  onConfirm,
}: {
  pendingRevoke: { userId: string; role: AppRole; roleLabel: string } | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog
      open={Boolean(pendingRevoke)}
      onOpenChange={(open) => {
        if (!open) onOpenChange(false);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Revogar role</AlertDialogTitle>
          <AlertDialogDescription>
            {pendingRevoke ? revokeSummary(pendingRevoke.userId, pendingRevoke.roleLabel) : ''}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={onConfirm}
          >
            Revogar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
