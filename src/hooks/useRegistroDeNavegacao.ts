import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import {
  instalarEnvioAoFechar,
  trackNavigation,
  type ViaDeNavegacao,
} from '@/services/navigationTelemetry';

/**
 * Etapas 166/167: registra a troca de tela com a rota de origem, a de destino e
 * o tempo que o usuario ficou na anterior.
 *
 * O "como" (via) vem da marca que quem navegou deixou em `marcarVia`: o menu,
 * o Voltar do cabecalho, o atalho e o FAB sabem por onde sairam; o Voltar do
 * navegador e detectado pelo evento `popstate`.
 *
 * Roda uma vez por troca de rota (o `AppLayout` e o layout unico das telas
 * internas), entao nenhum dos dois lados precisa se cadastrar em paralelo.
 */

let viaDaProximaTroca: ViaDeNavegacao | null = null;

/**
 * Avisa como a PROXIMA troca de rota vai acontecer. Quem chama e a navegacao
 * que sabe o nome dela (menu, breadcrumb, Voltar, atalho, FAB, busca).
 */
export function marcarVia(via: ViaDeNavegacao): void {
  viaDaProximaTroca = via;
}

/** Para os testes: esquece a marca pendente. */
export function esquecerVia(): void {
  viaDaProximaTroca = null;
}

/** Detecta o Voltar do navegador: `popstate` dispara antes do React trocar de rota. */
export function instalarDeteccaoDePopstate(
  target: Window = window,
): () => void {
  const aoVoltar = () => {
    marcarVia('browser-back');
  };
  target.addEventListener('popstate', aoVoltar);
  return () => target.removeEventListener('popstate', aoVoltar);
}

export function useRegistroDeNavegacao(): void {
  const location = useLocation();
  const anteriorRef = useRef<{ path: string; desde: number } | null>(null);

  useEffect(() => instalarEnvioAoFechar(), []);

  useEffect(() => {
    const agora = performance.now();
    const anterior = anteriorRef.current;
    const primaria = location.hash === '' && anterior === null;

    trackNavigation({
      event: 'route_change',
      from_path: anterior?.path,
      to_path: location.pathname,
      via: primaria ? 'deep-link' : (viaDaProximaTroca ?? 'programatico'),
      duration_ms: anterior ? Math.max(0, Math.round(agora - anterior.desde)) : undefined,
    });
    viaDaProximaTroca = null;
    anteriorRef.current = { path: location.pathname, desde: agora };
  }, [location.pathname, location.hash]);
}
