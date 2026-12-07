import { useState } from "react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

interface StaticMapImageProps {
  /** data URL PNG devolvida pelo geo-gateway */
  image?: string | null;
  /** largura/altura em pixels CSS (o bitmap do provedor vem em 2x) */
  width: number;
  height: number;
  alt: string;
  /** mostra o placeholder: a imagem ainda está sendo pedida ao provedor */
  carregando?: boolean;
  className?: string;
}

/**
 * Etapa 107: preview de rota/imagem estática com placeholder e `srcset`.
 *
 * - `aspect-ratio` fixo no contêiner: o espaço é reservado antes do bitmap chegar, então
 *   a lista não "pula" quando a imagem entra (CLS).
 * - `srcset` declara o bitmap como `2x`: Mapbox entrega `@2x` e Google entrega `scale=2`
 *   por padrão, e sem isso o navegador trata a imagem como 1x e borra em tela retina.
 * - `loading="lazy"` + `decoding="async"` mantêm o mapa fora do caminho crítico.
 */
export function StaticMapImage({
  image,
  width,
  height,
  alt,
  carregando = false,
  className,
}: StaticMapImageProps) {
  const [carregada, setCarregada] = useState(false);
  const mostrarPlaceholder = carregando || !image || !carregada;

  return (
    <div
      className={cn("relative w-full overflow-hidden rounded-lg border border-border/50", className)}
      style={{ aspectRatio: `${width} / ${height}` }}
      data-testid="static-map-image"
    >
      {mostrarPlaceholder && (
        <Skeleton
          className="absolute inset-0 h-full w-full"
          aria-hidden={image ? "false" : "true"}
          data-testid="static-map-placeholder"
        />
      )}
      {image && (
        <img
          src={image}
          srcSet={`${image} 2x`}
          sizes={`${width}px`}
          width={width}
          height={height}
          alt={alt}
          loading="lazy"
          decoding="async"
          onLoad={() => setCarregada(true)}
          className={cn(
            "relative h-full w-full object-cover transition-opacity duration-200",
            carregada ? "opacity-100" : "opacity-0",
          )}
        />
      )}
    </div>
  );
}
