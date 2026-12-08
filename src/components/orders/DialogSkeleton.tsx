import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * Placeholder exibido enquanto o chunk do dialog (`lazy()`) chega.
 * Tem a forma do proprio dialog para o layout nao pular quando o conteudo real monta.
 */
export function DialogSkeleton({ rotulo = 'Carregando' }: { rotulo?: string }) {
  return (
    <Dialog open>
      <DialogContent className="max-w-2xl" aria-busy="true">
        <DialogTitle className="sr-only">{rotulo}</DialogTitle>
        <Skeleton className="h-7 w-48" />
        <div className="space-y-3 mt-4">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-3/4" />
        </div>
      </DialogContent>
    </Dialog>
  );
}
