import { useEffect, useSyncExternalStore } from 'react';
import { RouteSkeleton } from '@/components/layout/RouteSkeleton';
import { assinarProgresso, concluirProgresso, iniciarProgresso, lerProgresso } from './route-progresso';
import { useNavV2Ativa } from '@/hooks/navV2Contexto';

export function RouteProgressBar() {
  const { ativo, valor } = useSyncExternalStore(assinarProgresso, lerProgresso, lerProgresso);
  const navV2Ativa = useNavV2Ativa();

  if (!navV2Ativa || !ativo) return null;

  return (
    <div
      role="progressbar"
      aria-label="Carregando a tela"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={valor}
      aria-live="polite"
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
