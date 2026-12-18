import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { destinoDeVoltar, rotaPorPath } from '@/routes/route-config';
import { useNavigationHistory, useOverlayStack } from '@/hooks/navegacao';
import { ESTADO_VOLTA } from '@/lib/voltaNavegacao';
import { useVoltarBloqueado } from '@/components/layout/voltar-bloqueado-contexto';

/**
 * Itens 607 (UX-031), 610 (UX-036) e 606 (UX-024): o mesmo Voltar do botao,
 * disparado pelo teclado. A tecla e escolhida pelo sistema operacional:
 * Alt+Seta esquerda no Windows/Linux, Cmd+Seta esquerda no macOS (e Cmd+[ ,
 * que o Chrome entende como Voltar do navegador).
 */
export type PlataformaDeAtalho = 'mac' | 'outros';

export function plataformaDeAtalho(): PlataformaDeAtalho {
  if (typeof navigator === 'undefined') return 'outros';
  return /mac|iphone|ipad|ipod/i.test(navigator.userAgent) ? 'mac' : 'outros';
}

/** Valor para `aria-keyshortcuts` (sintaxe do WAI-ARIA), conforme o sistema. */
export function atalhoDeVoltar(plataforma: PlataformaDeAtalho = plataformaDeAtalho()): string {
  return plataforma === 'mac' ? 'Meta+ArrowLeft' : 'Alt+ArrowLeft';
}

/** Texto legivel do atalho para o tooltip. */
export function rotuloDoAtalho(plataforma: PlataformaDeAtalho = plataformaDeAtalho()): string {
  return plataforma === 'mac' ? 'Atalho: ⌘ ←' : 'Atalho: Alt + ←';
}

/** Verdadeiro quando a tecla pressionada e o atalho de Voltar do sistema. */
export function ehAtalhoDeVoltar(
  evento: Pick<KeyboardEvent, 'key' | 'altKey' | 'metaKey' | 'ctrlKey' | 'shiftKey'>,
  plataforma: PlataformaDeAtalho = plataformaDeAtalho(),
): boolean {
  if (evento.key !== 'ArrowLeft' || evento.shiftKey) return false;
  // Ctrl+Setas e troca de area de trabalho no Windows/Linux: nao e nosso.
  if (evento.ctrlKey) return false;
  return plataforma === 'mac' ? evento.metaKey && !evento.altKey : evento.altKey && !evento.metaKey;
}

/**
 * Executa o Voltar: fecha o overlay do topo, se houver (UX-028), e senao
 * navega para o destino calculado pelo route-config (mesma regra do botao).
 */
export function useVoltarComAtalho() {
  const navigate = useNavigate();
  const location = useLocation();
  const [previous] = useNavigationHistory();
  const { fecharTopo } = useOverlayStack();
  // Item 611 (UX-037): o atalho respeita o mesmo bloqueio do botao.
  const { bloqueado } = useVoltarBloqueado();

  return useCallback(() => {
    if (bloqueado) return;
    if (fecharTopo()) return;
    navigate(destinoDeVoltar(location.pathname, previous), { state: ESTADO_VOLTA });
  }, [bloqueado, fecharTopo, navigate, location.pathname, previous]);
}

/** Tela sem pai declarado no route-config nao tem Voltar (UX-023). */
export function temVoltar(pathname: string): boolean {
  return Boolean(rotaPorPath(pathname)?.parent);
}
