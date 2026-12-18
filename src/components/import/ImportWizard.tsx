import type { ReactNode } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Stepper, type EtapaStepper } from '@/components/ui/stepper';

interface ImportWizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  titulo: string;
  descricao: string;
  icone?: ReactNode;
  /** Passos visiveis do assistente (Arquivo -> Conferir -> Importar -> Resultado). */
  etapas: readonly EtapaStepper[];
  /** Id do passo atual; o Stepper marca os anteriores como concluidos. */
  etapaAtual: string;
  /** Enquanto true, X, Esc e clique fora nao fecham o assistente. */
  bloqueado?: boolean;
  /** Chamado depois que o dialogo fecha de fato, para limpar o estado do fluxo. */
  aoFechar?: () => void;
  children: ReactNode;
  rodape?: ReactNode;
}

/**
 * Item 234: assistente de importacao CSV reutilizavel. Centraliza o dialogo, o
 * cabecalho e a trilha de passos (Stepper, UX-118); cada tela traz apenas o
 * conteudo do passo e as acoes do rodape.
 */
export function ImportWizard({
  open,
  onOpenChange,
  titulo,
  descricao,
  icone,
  etapas,
  etapaAtual,
  bloqueado = false,
  aoFechar,
  children,
  rodape,
}: ImportWizardProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v && bloqueado) return;
        onOpenChange(v);
        if (!v) aoFechar?.();
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {icone}
            {titulo}
          </DialogTitle>
          <DialogDescription>{descricao}</DialogDescription>
        </DialogHeader>
        <Stepper etapas={etapas} atual={etapaAtual} rotuloAcessivel={`Etapas: ${titulo}`} />
        <div className="space-y-4">{children}</div>
        {rodape && <div className="flex flex-wrap justify-end gap-2">{rodape}</div>}
      </DialogContent>
    </Dialog>
  );
}
