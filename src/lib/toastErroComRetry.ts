import { toast } from 'sonner';

/**
 * Item 132 (FE-140): toast de erro com a causa e, quando a acao pode ser
 * refeita sem redigitar nada, o botao "Tentar de novo" que executa a mesma
 * operacao de novo.
 */
export function toastErroComRetry(titulo: string, descricao?: string, tentarDeNovo?: () => void) {
  return toast.error(titulo, {
    description: descricao,
    action: tentarDeNovo ? { label: 'Tentar de novo', onClick: tentarDeNovo } : undefined,
  });
}
