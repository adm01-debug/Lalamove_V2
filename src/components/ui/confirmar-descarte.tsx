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

interface ConfirmarDescarteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDescartar: () => void;
  titulo?: string;
  descricao?: string;
  rotuloDescartar?: string;
}

/**
 * UX-127: confirmacao unica para fechar formulario que tem dado digitado.
 * Fica fora do `<Dialog>` pai porque o AlertDialog abre em portal proprio.
 */
export function ConfirmarDescarte({
  open,
  onOpenChange,
  onDescartar,
  titulo = 'Descartar as alteracoes?',
  descricao = 'O que foi digitado sera perdido.',
  rotuloDescartar = 'Descartar',
}: ConfirmarDescarteProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{titulo}</AlertDialogTitle>
          <AlertDialogDescription>{descricao}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Continuar editando</AlertDialogCancel>
          <AlertDialogAction onClick={onDescartar}>{rotuloDescartar}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
