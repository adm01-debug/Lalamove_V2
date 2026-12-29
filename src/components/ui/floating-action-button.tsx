import { useState, useEffect, useImperativeHandle, forwardRef, useCallback, useRef } from 'react';
import { cn } from '@/lib/utils';
import { Plus, X, GripVertical } from 'lucide-react';
import { Button } from './button';
import type { LucideIcon } from 'lucide-react';

// Re-export das variantes dedicadas (ExtendedFAB, MiniFAB, SpeedDialFAB).
export { ExtendedFAB, MiniFAB, SpeedDialFAB } from './fab-variants';

interface FABAction {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  variant?: 'primary' | 'secondary' | 'destructive' | 'success' | 'warning';
  badge?: number;
  disabled?: boolean;
  tooltip?: string;
}

interface FloatingActionButtonProps {
  actions: FABAction[];
  position?: 'bottom-right' | 'bottom-left' | 'bottom-center' | 'top-right' | 'top-left';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  totalBadge?: number;
  hasCriticalAlerts?: boolean;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  draggable?: boolean;
  expandDirection?: 'up' | 'down' | 'left' | 'right';
  showLabelsOnHover?: boolean;
  pulse?: boolean;
  glowColor?: string;
}

export interface FloatingActionButtonRef {
  toggle: () => void;
  open: () => void;
  close: () => void;
  getPosition: () => { x: number; y: number };
}

const positionClasses = {
  'bottom-right': 'bottom-6 right-6',
  'bottom-left': 'bottom-6 left-6',
  'bottom-center': 'bottom-6 left-1/2 -translate-x-1/2',
  'top-right': 'top-20 right-6',
  'top-left': 'top-20 left-6',
};

const sizeClasses = {
  sm: { button: 'w-10 h-10', icon: 'w-4 h-4', action: 'w-10 h-10' },
  md: { button: 'w-14 h-14', icon: 'w-6 h-6', action: 'w-12 h-12' },
  lg: { button: 'w-16 h-16', icon: 'w-7 h-7', action: 'w-14 h-14' },
  xl: { button: 'w-20 h-20', icon: 'w-8 h-8', action: 'w-16 h-16' },
};

const variantStyles = {
  primary: 'bg-primary text-primary-foreground hover:bg-primary/90',
  secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/90',
  destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
  success: 'bg-success text-success-foreground hover:bg-success/90',
  warning: 'bg-warning text-warning-foreground hover:bg-warning/90',
};

function FABBadge({
  count,
  className,
  pulse = false,
  variant = 'destructive',
}: {
  count: number;
  className?: string;
  pulse?: boolean;
  variant?: 'destructive' | 'primary' | 'success';
}) {
  if (count <= 0) return null;
  const bgClass = {
    destructive: 'bg-destructive text-destructive-foreground',
    primary: 'bg-primary text-primary-foreground',
    success: 'bg-success text-success-foreground',
  }[variant];
  return (
    <span
      className={cn(
        'absolute -top-1 -right-1 min-w-[20px] h-5 px-1.5 flex items-center justify-center text-xs font-bold rounded-full shadow-lg border-2 border-background animate-scale-in',
        bgClass,
        className,
      )}
    >
      <span key={count} className="animate-scale-in">
        {count > 99 ? '99+' : count}
      </span>
      {pulse && (
        <span className={cn('absolute inset-0 rounded-full animate-ping', bgClass)} />
      )}
    </span>
  );
}

function RippleEffect({ isActive }: { isActive: boolean }) {
  if (!isActive) return null;
  return (
    <div className="absolute inset-0 rounded-full bg-foreground/30 animate-ripple" />
  );
}

function GlowEffect({ color = 'primary', pulse = false }: { color?: string; pulse?: boolean }) {
  return (
    <div
      className={cn('absolute inset-0 rounded-full -z-10 blur-xl', pulse && 'animate-pulse-glow')}
      style={{
        background: `radial-gradient(circle, hsl(var(--${color}) / 0.4) 0%, transparent 70%)`,
      }}
    />
  );
}

export const FloatingActionButton = forwardRef<FloatingActionButtonRef, FloatingActionButtonProps>(
  (
    {
      actions,
      position = 'bottom-right',
      size = 'md',
      className,
      totalBadge = 0,
      hasCriticalAlerts = false,
      isOpen: controlledIsOpen,
      onOpenChange,
      draggable = false,
      expandDirection = 'up',
      showLabelsOnHover = true,
      pulse = false,
      glowColor,
    },
    ref,
  ) => {
    const [internalIsOpen, setInternalIsOpen] = useState(false);
    const [showRipple, setShowRipple] = useState(false);
    const [hoveredAction, setHoveredAction] = useState<number | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [offset, setOffset] = useState({ x: 0, y: 0 });
    const dragStart = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
    const menuRef = useRef<HTMLDivElement | null>(null);
    const gatilhoRef = useRef<HTMLButtonElement | null>(null);
    const isOpen = controlledIsOpen !== undefined ? controlledIsOpen : internalIsOpen;
    const setIsOpen = useCallback(
      (open: boolean) => {
        onOpenChange?.(open);
        setInternalIsOpen(open);
      },
      [onOpenChange],
    );
    const sizes = sizeClasses[size];

    const itensDoMenu = useCallback(
      () =>
        Array.from(
          menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([disabled])') ?? [],
        ),
      [],
    );

    // 2.4.3: o bloco do menu vem ANTES do gatilho no DOM, entao o Tab seguinte ao
    // abrir caía no botao invisivel de fechar e no resto da pagina — so dava para
    // chegar nos itens com Shift+Tab, em ordem invertida. Levar o foco para dentro
    // resolve a ordem sem reordenar o JSX (a animacao depende dessa ordem).
    const estavaAberto = useRef(false);
    useEffect(() => {
      if (isOpen && !estavaAberto.current) {
        itensDoMenu()[0]?.focus();
      } else if (!isOpen && estavaAberto.current) {
        // Fechou: devolve o foco a quem abriu, senao ele cai no <body>.
        gatilhoRef.current?.focus();
      }
      estavaAberto.current = isOpen;
    }, [isOpen, itensDoMenu]);

    useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => {
        if (!isOpen) return;
        const num = parseInt(e.key);
        if (num >= 1 && num <= actions.length) {
          e.preventDefault();
          const action = actions[num - 1];
          if (!action.disabled) {
            action.onClick();
            setIsOpen(false);
          }
        }
        if (e.key === 'Escape') {
          setIsOpen(false);
          return;
        }
        // role="menu" promete navegacao por setas ao leitor de tela (4.1.2); sem
        // isto a promessa era falsa. O menu e horizontal, entao os dois eixos valem.
        const itens = itensDoMenu();
        if (!itens.length) return;
        const atual = itens.indexOf(document.activeElement as HTMLButtonElement);
        const ir = (i: number) => {
          e.preventDefault();
          itens[(i + itens.length) % itens.length]?.focus();
        };
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') ir(atual + 1);
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ir(atual <= 0 ? itens.length - 1 : atual - 1);
        else if (e.key === 'Home') ir(0);
        else if (e.key === 'End') ir(itens.length - 1);
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, actions, setIsOpen, itensDoMenu]);

    useImperativeHandle(
      ref,
      () => ({
        toggle: () => setIsOpen(!isOpen),
        open: () => setIsOpen(true),
        close: () => setIsOpen(false),
        getPosition: () => ({ ...offset }),
      }),
      [isOpen, setIsOpen, offset],
    );

    const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
      if (!draggable) return;
      dragStart.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
      e.currentTarget.setPointerCapture(e.pointerId);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
      if (!dragStart.current) return;
      const dx = e.clientX - dragStart.current.x;
      const dy = e.clientY - dragStart.current.y;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) setIsDragging(true);
      setOffset({ x: dragStart.current.ox + dx, y: dragStart.current.oy + dy });
    };

    const handlePointerUp = () => {
      if (!dragStart.current) return;
      dragStart.current = null;
      setIsDragging(false);
      if (Math.abs(offset.x) < 50 && Math.abs(offset.y) < 50) setOffset({ x: 0, y: 0 });
    };

    const dragProps = draggable
      ? {
          onPointerDown: handlePointerDown,
          onPointerMove: handlePointerMove,
          onPointerUp: handlePointerUp,
          onPointerCancel: handlePointerUp,
          style: { transform: `translate(${offset.x}px, ${offset.y}px)` },
        }
      : {};

    const handleClick = () => {
      setShowRipple(true);
      setTimeout(() => setShowRipple(false), 600);
      setIsOpen(!isOpen);
    };

    const getActionContainerStyles = () => {
      switch (expandDirection) {
        case 'up':
          return 'flex-col-reverse bottom-full mb-3';
        case 'down':
          return 'flex-col top-full mt-3';
        case 'left':
          return 'flex-row-reverse right-full mr-3';
        case 'right':
          return 'flex-row left-full ml-3';
      }
    };

    // Single action mode
    if (actions.length === 1) {
      const action = actions[0];
      const Icon = action.icon;
      return (
        <div
          className={cn('fixed z-50 animate-scale-in hover:scale-105 active:scale-95 transition-transform', positionClasses[position], className)}
          {...dragProps}
        >
          <div className="relative">
            {(pulse || glowColor) && <GlowEffect color={glowColor || 'primary'} pulse={pulse} />}
            <Button aria-label={action.label}
              size="icon"
              onClick={action.onClick}
              disabled={action.disabled}
              className={cn(
                sizes.button,
                'rounded-full shadow-2xl relative overflow-hidden bg-gradient-to-br from-primary via-primary to-accent hover:shadow-primary/25 hover:shadow-xl transition-shadow duration-300',
              )}
            >
              <Icon className={cn(sizes.icon, 'relative z-10')} />
            </Button>
            {action.badge && <FABBadge count={action.badge} pulse={hasCriticalAlerts} />}
          </div>
        </div>
      );
    }

    return (
      <>
        <div
          className={cn('fixed z-50 animate-scale-in', !isDragging && positionClasses[position], className)}
          {...dragProps}
        >
          {draggable && !isOpen && (
            <div className="absolute -top-6 left-1/2 -translate-x-1/2 opacity-0 hover:opacity-100">
              <GripVertical aria-hidden="true" className="w-4 h-4 text-muted-foreground" />
            </div>
          )}

          {isOpen && (
              <div
                ref={menuRef}
                role="menu"
                aria-label="Ações rápidas"
                className={cn('absolute flex gap-3 animate-fade-in', getActionContainerStyles())}
              >
                {actions.map((action, index) => {
                  const Icon = action.icon;
                  const isHovered = hoveredAction === index;
                  return (
                    <div
                      key={index}
                      style={{ animationDelay: `${index * 50}ms`, animationFillMode: 'both' }}
                      className="flex items-center gap-2 animate-scale-in"
                      onMouseEnter={() => setHoveredAction(index)}
                      onMouseLeave={() => setHoveredAction(null)}
                    >
                      <span
                        className={cn(
                          'w-6 h-6 rounded-lg text-xs font-mono font-bold flex items-center justify-center shadow-md bg-background/90 backdrop-blur-md border border-border/50 transition-transform',
                          isHovered ? 'text-primary scale-110' : 'text-muted-foreground',
                        )}
                      >
                        {index + 1}
                      </span>
                      {(showLabelsOnHover ? isHovered : true) && (
                          <span
                            className="px-3 py-1.5 rounded-xl text-sm font-medium shadow-lg bg-card/95 backdrop-blur-md border border-border/50 whitespace-nowrap flex items-center gap-2 overflow-hidden animate-fade-in"
                          >
                            {action.label}
                            {action.badge && action.badge > 0 && (
                              <span
                                className={cn(
                                  'min-w-[18px] h-[18px] px-1 flex items-center justify-center text-xs font-bold rounded-full',
                                  action.variant === 'destructive'
                                    ? 'bg-destructive text-destructive-foreground'
                                    : 'bg-primary text-primary-foreground',
                                )}
                              >
                                {action.badge > 99 ? '99+' : action.badge}
                              </span>
                            )}
                          </span>
                        )}
                      <div
                        className="relative group hover:scale-110 active:scale-90 transition-transform"
                      >
                        <Button
                          role="menuitem"
                          size="icon"
                          onClick={() => {
                            if (!action.disabled) {
                              action.onClick();
                              setIsOpen(false);
                            }
                          }}
                          disabled={action.disabled}
                          className={cn(
                            sizes.action,
                            'rounded-full shadow-lg relative overflow-hidden',
                            variantStyles[action.variant || 'primary'],
                            action.disabled && 'opacity-50 cursor-not-allowed',
                          )}
                          title={action.tooltip}
                        >
                          <Icon className="w-5 h-5 relative z-10" />
                          <div className="absolute inset-0 bg-foreground/20 -translate-x-full group-hover:translate-x-full transition-transform duration-500" />
                        </Button>
                        {action.badge && action.badge > 0 && (
                          <FABBadge
                            count={action.badge}
                            className="scale-75"
                            variant={action.variant === 'destructive' ? 'destructive' : 'primary'}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

          <div
            className={cn('relative group', !isDragging && 'hover:scale-105 active:scale-95 transition-transform')}
          >
            {(pulse || glowColor) && !isOpen && (
              <GlowEffect color={glowColor || 'primary'} pulse={pulse} />
            )}
            <Button ref={gatilhoRef}
              aria-label={isOpen ? 'Fechar menu de ações' : 'Abrir menu de ações'}
              aria-expanded={isOpen}
              aria-haspopup="menu"
              size="icon"
              onClick={handleClick}
              className={cn(
                sizes.button,
                'rounded-full shadow-2xl relative overflow-hidden transition-all duration-300',
                isOpen
                  ? 'bg-muted text-muted-foreground hover:bg-muted/90'
                  : 'bg-gradient-to-br from-primary via-primary to-accent hover:shadow-primary/30 hover:shadow-xl',
              )}
            >
              <div className={cn('transition-transform duration-300', isOpen && 'rotate-45')}>
                {isOpen ? <X aria-hidden="true" className={sizes.icon} /> : <Plus aria-hidden="true" className={sizes.icon} />}
              </div>
              <RippleEffect isActive={showRipple} />
            </Button>
            {!isOpen && <FABBadge count={totalBadge} pulse={hasCriticalAlerts} />}
          </div>
        </div>

        {isOpen && (
          <button
            type="button"
            aria-label="Fechar ao clicar fora"
            className="fixed inset-0 bg-background/40 backdrop-blur-sm z-40 animate-fade-in cursor-default"
            onClick={() => setIsOpen(false)}
          />
        )}
      </>
    );
  },
);

FloatingActionButton.displayName = 'FloatingActionButton';
