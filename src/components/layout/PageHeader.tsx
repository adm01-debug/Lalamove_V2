import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface PageHeaderProps {
  /** Titulo da pagina. Vira o <h1> unico da tela. */
  titulo: string;
  descricao?: ReactNode;
  /** Rotulo do botao de voltar. Sem `onVoltar` o botao nao aparece. */
  voltarRotulo?: string;
  onVoltar?: () => void;
  /** Linha de aviso abaixo da descricao (ex.: modo leitura). */
  aviso?: ReactNode;
  /** Botoes de acao alinhados a direita. */
  acoes?: ReactNode;
  className?: string;
}

/**
 * Cabecalho padrao de pagina: um <h1> dono do titulo, o botao de voltar a esquerda
 * e as acoes a direita. Existe para a pagina nao repetir o proprio cabecalho
 * (UX-137) nem competir com o header do AppLayout.
 */
export function PageHeader({
  titulo,
  descricao,
  voltarRotulo,
  onVoltar,
  aviso,
  acoes,
  className,
}: PageHeaderProps) {
  return (
    <div className={cn('flex flex-wrap items-start gap-3', className)}>
      {voltarRotulo && onVoltar ? (
        <Button variant="ghost" size="sm" onClick={onVoltar} className="shrink-0">
          <ArrowLeft className="mr-1 h-4 w-4" aria-hidden="true" /> {voltarRotulo}
        </Button>
      ) : null}
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl font-bold break-words">{titulo}</h1>
        {descricao ? <p className="text-sm text-muted-foreground">{descricao}</p> : null}
        {aviso}
      </div>
      {acoes ? <div className="flex flex-wrap items-center gap-2">{acoes}</div> : null}
    </div>
  );
}
