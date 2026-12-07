/**
 * Etapa 108: o gatilho da busca global sai do `Header` e fica isolado aqui.
 *
 * E o unico pedaco do cabecalho que reage a `matchMedia` e a atalhos de teclado;
 * separado, interagir com a busca nao arrasta o avatar, as notificacoes nem o
 * menu do usuario para o mesmo render.
 */
import { useMemo } from 'react';
import { Search } from 'lucide-react';
import { motion } from 'framer-motion';
import { getShortcutSymbol } from '@/components/layout/header/header-utils';

interface HeaderSearchProps {
  onOpen: () => void;
}

export function HeaderSearch({ onOpen }: HeaderSearchProps) {
  const shortcutSymbol = useMemo(() => getShortcutSymbol(undefined), []);

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.1 }}
      className="relative hidden lg:block group"
    >
      <div className="absolute inset-0 bg-gradient-to-r from-primary/10 via-accent/10 to-info/10 rounded-xl blur-xl opacity-0 group-focus-within:opacity-100 transition-opacity duration-300" />
      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-hover:text-primary group-focus-within:text-primary transition-colors duration-200 pointer-events-none" />
      <button
        type="button"
        aria-label={`Abrir busca e navegação rápida (${shortcutSymbol}K)`}
        onClick={onOpen}
        className="w-56 xl:w-72 h-10 pl-10 pr-16 text-left text-sm text-muted-foreground bg-secondary/30 border border-border/30 rounded-xl backdrop-blur-sm hover:bg-secondary/50 hover:border-primary/30 focus:bg-secondary/50 focus:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/20 focus:outline-none transition-all duration-200"
      >
        Buscar em tudo…
      </button>
      <kbd
        aria-hidden="true"
        className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none flex items-center gap-0.5 rounded-md border border-border/50 bg-background/60 px-1.5 py-0.5 font-mono text-xs font-semibold text-muted-foreground"
      >
        {shortcutSymbol}K
      </kbd>
    </motion.div>
  );
}
