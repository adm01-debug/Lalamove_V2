import { useState, useEffect, useMemo } from 'react';
import { useFuseSearchWithMatches } from '@/hooks/useFuseSearch';
// HighlightText removed
import { Search, X, Keyboard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
// Badge removed
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';

import { SHORTCUTS, SHORTCUT_CATEGORY_ORDER, type ShortcutEntry } from '@/lib/shortcuts';

interface KeyboardShortcutsHelpProps {
  /** Item 491: o `?` e o botao flutuante abrem esta ajuda; o estado mora no AppLayout. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function KeyboardShortcutsHelp({ open, onOpenChange }: KeyboardShortcutsHelpProps) {
  const [search, setSearch] = useState('');

  // Etapa 133: o atalho `?` e tratado num lugar so (AppLayout, que abre o
  // KeyboardShortcutsModal). Antes este componente tambem escutava `?` e as
  // duas ajudas abriam ao mesmo tempo.

  // Fuzzy search with Fuse.js - with match highlighting
  const shortcutSearchKeys = useMemo(() => ['description', 'category'], []);
  const listaRegistro = useMemo(() => [...SHORTCUTS], []);
  const shortcutSearchResults = useFuseSearchWithMatches(listaRegistro, shortcutSearchKeys, search);
  const filteredShortcuts: ShortcutEntry[] = search.trim()
    ? shortcutSearchResults.map(r => ({ ...r.item, _matches: r.matches }))
    : [...SHORTCUTS];

  const groupedShortcuts = SHORTCUT_CATEGORY_ORDER.reduce((acc, category) => {
    const items = filteredShortcuts.filter(s => s.category === category);
    if (items.length > 0) {
      acc[category] = items;
    }
    return acc;
  }, {} as Record<string, ShortcutEntry[]>);

  return (
    <>
      {/* Floating help button */}
      <button
        type="button"
        onClick={() => onOpenChange(true)}
        className={cn(
          "fixed bottom-20 left-4 z-40 p-3 rounded-full",
          "bg-card/80 backdrop-blur-xl border border-border shadow-lg",
          "hover:bg-accent hover:scale-105 transition-all duration-200",
          "hidden md:flex items-center justify-center"
        )}
        title="Atalhos de teclado (?)"
      >
        <Keyboard aria-hidden="true" className="h-5 w-5 text-muted-foreground" />
      </button>

      <Dialog
        open={open}
        onOpenChange={(aberto) => {
          onOpenChange(aberto);
          if (!aberto) setSearch('');
        }}
      >
        <DialogContent className="max-w-2xl max-h-[80vh] p-0 overflow-hidden">
          <DialogHeader className="p-6 pb-4 border-b">
            <DialogTitle className="flex items-center gap-2">
              <Keyboard aria-hidden="true" className="h-5 w-5 text-primary" />
              Atalhos de Teclado
            </DialogTitle>
          </DialogHeader>

          {/* Search */}
          <div className="px-6 py-3 border-b bg-muted/30">
            <div className="relative">
              <Search aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar atalhos..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 bg-background"
              />
              {search && (
                <Button aria-label="Limpar busca"
                  variant="ghost"
                  size="icon"
                  className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                  onClick={() => setSearch('')}
                >
                  <X aria-hidden="true" className="h-3 w-3" />
                </Button>
              )}
            </div>
          </div>

          <ScrollArea className="max-h-[50vh]">
            <div className="p-6 space-y-6">
                {(Object.entries(groupedShortcuts) as [string, ShortcutEntry[]][]).map(([category, items]) => (
                  <div
                    key={category}
                    className="space-y-3 animate-fade-in"
                  >
                    <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                      {category}
                    </h3>
                    <div className="grid gap-2">
                      {items.map((shortcut) => (
                        <div
                          key={shortcut.id}
                          className={cn(
                            "flex items-center justify-between p-3 rounded-lg animate-fade-in",
                            "bg-muted/30 hover:bg-muted/50 transition-colors"
                          )}
                        >
                          <span className="text-sm">{shortcut.description}</span>
                          <div className="flex items-center gap-1">
                            {shortcut.keys.map((key, i) => (
                              <div key={i} className="flex items-center gap-1">
                                {i > 0 && (
                                  <span className="text-xs text-muted-foreground mx-1">ou</span>
                                )}
                                <KeyCombo keys={key} />
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}

              {filteredShortcuts.length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  <Keyboard aria-hidden="true" className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>Nenhum atalho encontrado</p>
                </div>
              )}
            </div>
          </ScrollArea>

          {/* Footer */}
          <div className="px-6 py-4 border-t bg-muted/30">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Pressione <KeyCombo keys="?" /> para abrir esta ajuda</span>
              <span>Pressione <KeyCombo keys="Esc" /> para fechar</span>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

interface KeyComboProps {
  keys: string;
  className?: string;
}

function KeyCombo({ keys, className }: KeyComboProps) {
  const parts = keys.split('+');
  
  return (
    <div className={cn("flex items-center gap-0.5", className)}>
      {parts.map((part, i) => (
        <div key={i} className="flex items-center">
          {i > 0 && <span className="text-muted-foreground mx-0.5 text-xs">+</span>}
          <kbd className={cn(
            "inline-flex items-center justify-center min-w-[24px] h-6 px-1.5",
            "text-xs font-mono font-medium",
            "bg-background border border-border rounded shadow-sm",
            "text-foreground"
          )}>
            {formatKey(part)}
          </kbd>
        </div>
      ))}
    </div>
  );
}

function formatKey(key: string): string {
  const isMac = typeof navigator !== 'undefined' && navigator.platform.includes('Mac');
  
  const keyMap: Record<string, string> = {
    'Ctrl': isMac ? '⌘' : 'Ctrl',
    'Alt': isMac ? '⌥' : 'Alt',
    'Shift': isMac ? '⇧' : 'Shift',
    'Enter': '↵',
    'Esc': 'Esc',
    'Tab': '⇥',
    'Backspace': '⌫',
    'Delete': '⌦',
    'Space': '␣',
    'ArrowUp': '↑',
    'ArrowDown': '↓',
    'ArrowLeft': '←',
    'ArrowRight': '→',
  };
  
  return keyMap[key] || key.toUpperCase();
}

// Hook to use keyboard shortcuts in components
export function useKeyboardShortcuts(
  shortcuts: { key: string; callback: () => void; ctrl?: boolean; shift?: boolean; alt?: boolean }[]
) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if typing in input
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      for (const shortcut of shortcuts) {
        const keyMatch = e.key.toLowerCase() === shortcut.key.toLowerCase();
        const ctrlMatch = shortcut.ctrl ? e.ctrlKey || e.metaKey : !e.ctrlKey && !e.metaKey;
        const shiftMatch = shortcut.shift ? e.shiftKey : !e.shiftKey;
        const altMatch = shortcut.alt ? e.altKey : !e.altKey;

        if (keyMatch && ctrlMatch && shiftMatch && altMatch) {
          e.preventDefault();
          shortcut.callback();
          break;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [shortcuts]);
}

// Export KeyCombo for use in other components
export { KeyCombo };
