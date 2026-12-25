import { Link, useLocation } from 'react-router-dom';
import { destinoDeVoltar, rotaPorPath, tituloDaRota } from '@/routes/route-config';
import { useNavigationHistory, useOverlayStack } from '@/hooks/navegacao';
import { atalhoDeVoltar, rotuloDoAtalho } from '@/hooks/useVoltarComAtalho';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { ESTADO_VOLTA } from '@/lib/voltaNavegacao';
import { useVoltarBloqueado } from '@/components/layout/voltar-bloqueado-contexto';
import { marcarVia } from '@/hooks/useRegistroDeNavegacao';
import { trackNavigation } from '@/services/navigationTelemetry';
import { useExperiment } from '@/hooks/useExperiment';
import {
  EXPERIMENTO_ROTULO_VOLTAR,
  VARIANTES_ROTULO_VOLTAR,
  rotuloDoBraco,
  viaComAtribuicao,
} from '@/lib/experiment';

interface BackButtonProps {
  className?: string;
  variant?: 'ghost' | 'outline' | 'secondary' | 'glass';
  size?: 'default' | 'sm' | 'lg' | 'icon';
  label?: string;
  showLabel?: boolean;
  /** Item 611 (UX-037): trava o Voltar durante uma operacao em andamento. */
  disabled?: boolean;
  bloqueado?: boolean;
  motivoBloqueio?: string;
}

export function BackButton({
  className,
  variant = 'glass',
  size = 'icon',
  label = 'Voltar',
  showLabel = false,
  disabled = false,
  bloqueado = false,
  motivoBloqueio,
}: BackButtonProps) {
  const location = useLocation();
  const [previous] = useNavigationHistory();
  const { fecharTopo } = useOverlayStack();
  const bloqueioGlobal = useVoltarBloqueado();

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
  // Etapa 179 (UX-179): A = seta sozinha; B = seta + "Voltar para <destino>".
  const { atribuicao: atribuicaoDoRotulo } = useExperiment(
    EXPERIMENTO_ROTULO_VOLTAR,
    VARIANTES_ROTULO_VOLTAR,
  );
  const textoNoBotao = showLabel ? label : atribuicaoDoRotulo?.indice === 1 ? textoDoVoltar : null;
  const viaDoVoltar = viaComAtribuicao('back-button', atribuicaoDoRotulo);
  const rotuloDoBracoDoSorteio = atribuicaoDoRotulo ? rotuloDoBraco(atribuicaoDoRotulo) : undefined;
  const motivoTravado = motivoBloqueio ?? bloqueioGlobal.motivo;
  const travado = disabled || bloqueado || bloqueioGlobal.bloqueado;

  const aoClicar = (evento: React.MouseEvent<HTMLAnchorElement>) => {
    if (travado) {
      evento.preventDefault();
      return;
    }
    // Item 612 (UX-038): Ctrl/Cmd/Shift/clique do meio abrem o Voltar em nova
    // aba pelo href nativo do <a>; so o clique simples e interceptado.
    if (evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) {
      return;
    }
    // UX-028: com overlay aberto o Voltar fecha o overlay; navegar por baixo
    // deixava o modal aberto por cima de outra tela.
    if (fecharTopo()) {
      evento.preventDefault();
      // Etapa 166: o Voltar fechou um overlay em vez de trocar de tela.
      trackNavigation({
        event: 'back_click',
        from_path: location.pathname,
        via: viaDoVoltar,
        variante: rotuloDoBracoDoSorteio,
      });
      return;
    }
    // Etapa 167: a proxima troca de rota veio do Voltar do cabecalho.
    // Etapa 178: o braco do experimento viaja no proprio `via`.
    marcarVia(viaDoVoltar);
    trackNavigation({
      event: 'back_click',
      from_path: location.pathname,
      to_path: destino,
      via: viaDoVoltar,
      variante: rotuloDoBracoDoSorteio,
    });
  };

  const conteudo = (
    <>
      {/* Hover glow effect */}
      <div className="absolute inset-0 bg-primary/5 opacity-0 group-hover:opacity-100 transition-opacity duration-slow ease-motion" />

      <ArrowLeft aria-hidden="true" className={cn(
        "w-4 h-4 relative z-10 transition-transform duration-slow ease-motion group-hover:-translate-x-1",
        textoNoBotao && "mr-2"
      )} />
      {textoNoBotao && <span className="relative z-10 font-medium">{textoNoBotao}</span>}
    </>
  );

  const classes = cn(
    "group transition-all duration-slow ease-motion relative overflow-hidden",
    variant === 'glass' && "bg-background/20 backdrop-blur-md border-border/30 hover:bg-background/40 hover:border-primary/30",
    !textoNoBotao && "rounded-xl h-11 w-11 md:h-10 md:w-10",
    className
  );

  return (
    !isRootPath && (
        <div className="flex-shrink-0 animate-scale-in">
          <Tooltip>
            <TooltipTrigger asChild>
<<<<<<< HEAD
              {travado ? (
                <Button
                  variant={variant}
                  size={textoNoBotao ? 'default' : size}
                  disabled
                  className={classes}
                  /* UX-030: o leitor de tela precisa ouvir o destino, nao so "voltar" */
                  aria-label={textoNoBotao ?? textoDoVoltar}
                  /* Item 610: anuncia o atalho; item 606: botao com aria-keyshortcuts. */
                  aria-keyshortcuts={atalhoDeVoltar()}
                  title={motivoTravado ?? undefined}
                >
                  {conteudo}
                </Button>
              ) : (
                <Button asChild variant={variant} size={textoNoBotao ? 'default' : size} className={classes}>
                  <Link
                    to={destino}
                    state={ESTADO_VOLTA}
                    onClick={aoClicar}
                    aria-label={textoNoBotao ?? textoDoVoltar}
                    aria-keyshortcuts={atalhoDeVoltar()}
                  >
                    {conteudo}
                  </Link>
                </Button>
              )}
=======
              <Button
                variant={variant}
                size={showLabel ? 'default' : size}
                onClick={handleBack}
                className={cn(
                  "group transition-all duration-300 relative overflow-hidden",
                  variant === 'glass' && "bg-background/20 backdrop-blur-md border-border/30 hover:bg-background/40 hover:border-primary/30",
                  !showLabel && "rounded-xl h-10 w-10",
                  className
                )}
                /* UX-030: o leitor de tela precisa ouvir o destino, nao so "voltar" */
                aria-label={showLabel ? label : 'Voltar para a página anterior'}
              >
                {/* Hover glow effect */}
                <div className="absolute inset-0 bg-primary/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                
                <ArrowLeft className={cn(
                  "w-4 h-4 relative z-10 transition-transform duration-300 group-hover:-translate-x-1",
                  showLabel && "mr-2"
                )} />
                {showLabel && <span className="relative z-10 font-medium">{label}</span>}
              </Button>
>>>>>>> origin/claude/fix-lote-edge-front-261217-2145
            </TooltipTrigger>
            <TooltipContent side="right" sideOffset={10} className="bg-background/95 backdrop-blur-xl border-border/50 text-xs">
              <p>{textoDoVoltar}</p>
              {travado && motivoTravado ? (
                <p className="text-destructive">{motivoTravado}</p>
              ) : (
                <p className="text-muted-foreground">{rotuloDoAtalho()}</p>
              )}
            </TooltipContent>
          </Tooltip>
        </div>
    )
  );
}
