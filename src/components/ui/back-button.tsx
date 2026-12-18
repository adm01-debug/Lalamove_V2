import { useNavigate, useLocation } from 'react-router-dom';
import { destinoDeVoltar, rotaPorPath, tituloDaRota } from '@/routes/route-config';
import { useNavigationHistory, useOverlayStack } from '@/hooks/navegacao';
import { atalhoDeVoltar, rotuloDoAtalho } from '@/hooks/useVoltarComAtalho';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { ESTADO_VOLTA } from '@/lib/voltaNavegacao';

interface BackButtonProps {
  className?: string;
  variant?: 'ghost' | 'outline' | 'secondary' | 'glass';
  size?: 'default' | 'sm' | 'lg' | 'icon';
  label?: string;
  showLabel?: boolean;
}

export function BackButton({ 
  className, 
  variant = 'glass', 
  size = 'icon', 
  label = 'Voltar',
  showLabel = false 
}: BackButtonProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [previous] = useNavigationHistory();
  const { fecharTopo } = useOverlayStack();

  // UX-023: sem pai declarado no route-config a tela e raiz — o Voltar ali so
  // serviria para sair do sistema, entao o botao nao aparece.
  const isRootPath = !rotaPorPath(location.pathname)?.parent;

  // U1: sobe a hierarquia do route-config; o `window.history.length` antigo
  // contava a sessao do navegador e fazia o Voltar sair do sistema.
  const destino = destinoDeVoltar(location.pathname, previous);
  // Itens 610 (UX-036) e 606 (UX-024): o rotulo anuncia para onde o Voltar
  // leva, nao um "pagina anterior" generico, e carrega o atalho que executa a
  // mesma acao (o handler mora no AppLayout).
  const destinoLabel = tituloDaRota(destino).title;
  const textoDoVoltar = `Voltar para ${destinoLabel}`;

  const handleBack = () => {
    // UX-028: com overlay aberto o Voltar fecha o overlay; navegar por baixo
    // deixava o modal aberto por cima de outra tela.
    if (fecharTopo()) return;
    // U1: sobe a hierarquia do route-config; o `window.history.length` antigo
    // contava a sessao do navegador e fazia o Voltar sair do sistema.
    navigate(destino, { state: ESTADO_VOLTA });
  };

  return (
    !isRootPath && (
        <div className="flex-shrink-0 animate-scale-in">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={variant}
                size={showLabel ? 'default' : size}
                onClick={handleBack}
                className={cn(
                  "group transition-all duration-slow ease-motion relative overflow-hidden",
                  variant === 'glass' && "bg-background/20 backdrop-blur-md border-border/30 hover:bg-background/40 hover:border-primary/30",
                  !showLabel && "rounded-xl h-11 w-11 md:h-10 md:w-10",
                  className
                )}
                /* UX-030: o leitor de tela precisa ouvir o destino, nao so "voltar" */
                aria-label={showLabel ? label : textoDoVoltar}
                /* Item 610: anuncia o atalho; item 606: botao com aria-keyshortcuts. */
                aria-keyshortcuts={atalhoDeVoltar()}
              >
                {/* Hover glow effect */}
                <div className="absolute inset-0 bg-primary/5 opacity-0 group-hover:opacity-100 transition-opacity duration-slow ease-motion" />
                
                <ArrowLeft className={cn(
                  "w-4 h-4 relative z-10 transition-transform duration-slow ease-motion group-hover:-translate-x-1",
                  showLabel && "mr-2"
                )} />
                {showLabel && <span className="relative z-10 font-medium">{label}</span>}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right" sideOffset={10} className="bg-background/95 backdrop-blur-xl border-border/50 text-xs">
              <p>{textoDoVoltar}</p>
              <p className="text-muted-foreground">{rotuloDoAtalho()}</p>
            </TooltipContent>
          </Tooltip>
        </div>
    )
  );
}
