import type { ElementType, ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface TruncateTextProps {
  children: ReactNode;
  /** Texto do tooltip nativo; por padrao usa o proprio conteudo textual. */
  title?: string;
  className?: string;
  as?: ElementType;
}

/**
 * Texto com `truncate` e `title`: FE-155. Garante que onde o texto pode variar
 * (nome, endereco, mensagem de erro) o valor completo fique acessivel ao passar
 * o mouse, mesmo quando a largura disponivel corta a exibicao.
 */
export function TruncateText({ children, title, className, as: Tag = 'span' }: TruncateTextProps) {
  const fallback =
    typeof children === 'string' || typeof children === 'number' ? String(children) : undefined;
  return (
    <Tag title={title ?? fallback} className={cn('truncate', className)}>
      {children}
    </Tag>
  );
}
