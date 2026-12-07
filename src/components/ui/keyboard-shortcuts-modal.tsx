import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

import { SHORTCUTS, SHORTCUT_CATEGORY_ORDER, type ShortcutEntry } from "@/lib/shortcuts";

function KeyBadge({ children }: { children: React.ReactNode }) {
  return (
    <kbd className={cn(
      "inline-flex items-center justify-center",
      "min-w-[24px] h-6 px-1.5",
      "text-xs font-mono font-semibold",
      "bg-muted border border-border rounded",
      "shadow-sm"
    )}>
      {children}
    </kbd>
  );
}

interface KeyboardShortcutsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function KeyboardShortcutsModal({ open, onOpenChange }: KeyboardShortcutsModalProps) {
  // Etapa 133: lista vem do registro unico (src/lib/shortcuts.ts).
  const groupedShortcuts = SHORTCUT_CATEGORY_ORDER.reduce((acc, category) => {
    const doGrupo = SHORTCUTS.filter((atalho) => atalho.category === category);
    if (doGrupo.length > 0) acc[category] = [...doGrupo];
    return acc;
  }, {} as Record<string, ShortcutEntry[]>);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="text-xl">⌨️</span>
            Atalhos de Teclado
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-6 py-4 max-h-[60vh] overflow-y-auto">
          {(Object.entries(groupedShortcuts) as [string, ShortcutEntry[]][]).map(([category, categoryShortcuts]) => (
            <div key={category} className="space-y-3">
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                {category}
              </h3>
              <div className="space-y-2">
                {categoryShortcuts.map((shortcut, index) => (
                  <div 
                    key={index}
                    className="flex items-center justify-between py-1.5 px-2 rounded-lg hover:bg-muted/50 transition-colors"
                  >
                    <span className="text-sm text-foreground">
                      {shortcut.description}
                    </span>
                    <div className="flex items-center gap-1">
                      {shortcut.keys.map((key, keyIndex) => (
                        <span key={keyIndex} className="flex items-center">
                          {key === "-" ? (
                            <span className="text-muted-foreground mx-0.5">-</span>
                          ) : key === "+" ? (
                            <span className="text-muted-foreground mx-0.5">+</span>
                          ) : (
                            <KeyBadge>{key}</KeyBadge>
                          )}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        
        <div className="pt-4 border-t">
          <p className="text-xs text-muted-foreground text-center">
            Pressione <KeyBadge>Esc</KeyBadge> ou clique fora para fechar
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
