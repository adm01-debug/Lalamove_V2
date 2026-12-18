import { useEffect, useSyncExternalStore } from 'react';
import { RouteSkeleton } from '@/components/layout/RouteSkeleton';

/**
 * Item 480: barra de progresso no topo enquanto a proxima rota (lazy) carrega.
 * Quem suspende avisa pelo fallback; quando o conteudo monta a barra fecha.
 */
type EstadoProgresso = { ativo: boolean; valor: number };

let estado: EstadoProgresso = { ativo: false, valor: 0 };
const ouvintes = new Set<() => void>();
let avanco: ReturnType<typeof setInterval> | undefined;
let encerramento: ReturnType<typeof setTimeout> | undefined;

function publicar(proximo: EstadoProgresso) {
  estado = proximo;
  ouvintes.forEach((ouvinte) => ouvinte());
}

export function iniciarProgresso() {
  if (encerramento) {
    clearTimeout(encerramento);
    encerramento = undefined;
  }
  if (avanco) clearInterval(avanco);
  publicar({ ativo: true, valor: 12 });
  avanco = setInterval(() => {
    if (!estado.ativo) return;
    publicar({ ativo: true, valor: Math.min(90, estado.valor + 8) });
  }, 200);
}

export function concluirProgresso() {
  if (avanco) {
    clearInterval(avanco);
    avanco = undefined;
  }
  if (!estado.ativo) return;
  publicar({ ativo: true, valor: 100 });
  encerramento = setTimeout(() => {
    publicar({ ativo: false, valor: 0 });
    encerramento = undefined;
  }, 200);
}

function assinar(ouvinte: () => void) {
  ouvintes.add(ouvinte);
  return () => ouvintes.delete(ouvinte);
}

function lerEstado() {
  return estado;
}

export function RouteProgressBar() {
  const { ativo, valor } = useSyncExternalStore(assinar, lerEstado, lerEstado);

  if (!ativo) return null;

  return (
    <div
      role="progressbar"
      aria-label="Carregando a tela"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={valor}
      className="fixed inset-x-0 top-0 z-[100] h-0.5 bg-transparent"
    >
      <div
        className="h-full bg-primary transition-all duration-200 ease-out"
        style={{ width: `${valor}%` }}
      />
    </div>
  );
}

export function FallbackDeRota({ pathname = '/' }: { pathname?: string }) {
  useEffect(() => {
    iniciarProgresso();
    return () => concluirProgresso();
  }, []);

  return <RouteSkeleton pathname={pathname} />;
}
