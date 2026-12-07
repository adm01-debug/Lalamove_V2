interface LiveMapTokenErrorProps {
  error: string;
  className?: string;
}

/** Etapa 168: tela de erro quando o token do Mapbox nao esta configurado. */
export function LiveMapTokenError({ error, className = '' }: LiveMapTokenErrorProps) {
  return (
    <div
      className={`relative rounded-xl overflow-hidden bg-secondary/30 flex items-center justify-center ${className}`}
    >
      <div className="text-center p-8">
        <p className="text-destructive font-medium mb-2">{error}</p>
        <p className="text-muted-foreground text-sm">Configure MAPBOX_ACCESS_TOKEN</p>
      </div>
    </div>
  );
}
