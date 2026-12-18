import { Skeleton } from '@/components/ui/skeleton';

import { tipoDeEsqueleto } from './route-skeleton-tipos';

function Cabecalho() {
  return (
    <div className="space-y-2">
      <Skeleton className="h-7 w-56" />
      <Skeleton className="h-4 w-80 max-w-full" />
    </div>
  );
}

function EsqueletoPainel() {
  return (
    <div className="space-y-6">
      <Cabecalho />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-xl border border-border/50 p-4 space-y-3">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-3 w-32" />
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-64 lg:col-span-2 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    </div>
  );
}

function EsqueletoLista() {
  return (
    <div className="space-y-6">
      <Cabecalho />
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-9 w-32" />
        <Skeleton className="h-9 w-32" />
      </div>
      <div className="rounded-xl border border-border/50 divide-y divide-border/50">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 p-4">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-28 hidden sm:block" />
            <Skeleton className="h-6 w-16 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

function EsqueletoFormulario() {
  return (
    <div className="space-y-6 max-w-3xl">
      <Cabecalho />
      <div className="rounded-xl border border-border/50 p-6 space-y-5">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-10 w-full" />
          </div>
        ))}
        <div className="flex justify-end gap-2 pt-2">
          <Skeleton className="h-9 w-24" />
          <Skeleton className="h-9 w-32" />
        </div>
      </div>
    </div>
  );
}

function EsqueletoMapa() {
  return (
    <div className="space-y-6">
      <Cabecalho />
      <div className="grid gap-4 lg:grid-cols-4">
        <Skeleton className="h-[60vh] lg:col-span-3 rounded-xl" />
        <div className="space-y-3">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function RouteSkeleton({ pathname }: { pathname: string }) {
  const tipo = tipoDeEsqueleto(pathname);
  return (
    // Item 481 + regra axe `scrollable-region-focusable`: o esqueleto fica em um
    // layer de posicionamento próprio (`relative` no pai, `absolute inset-0` aqui)
    // para nunca "estourar" o `<main>` durante o carregamento — quando ele era um
    // bloco normal, um esqueleto mais alto que o viewport tornava o `<main>`
    // scrollável sem descendente focável e o axe reprovava a tela inteira.
    <div className="relative min-h-full">
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        data-esqueleto={tipo}
        className="absolute inset-0 overflow-hidden p-4 md:p-6"
      >
        <span className="sr-only">Carregando a tela...</span>
        <div aria-hidden="true">
          {tipo === 'lista' && <EsqueletoLista />}
          {tipo === 'formulario' && <EsqueletoFormulario />}
          {tipo === 'mapa' && <EsqueletoMapa />}
          {tipo === 'painel' && <EsqueletoPainel />}
        </div>
      </div>
    </div>
  );
}
