import { useEffect } from "react";
import { AlertTriangle, CheckCircle2, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { StaticMapImage } from "@/components/map/StaticMapImage";
import { useStaticMap } from "@/hooks/useGeo";
import { resolveDeliveryPoint, type GeoAddress } from "@/hooks/useGeoSearch";
import { cn } from "@/lib/utils";

/**
 * Precisoes em que o provedor achou o numero exato na rua. As demais
 * (`medium`, `low`, `unknown`) podem cair no centroide do quarteirao ou no
 * meio da rua: o motorista nao acha o portao e o pedido vira reentrega.
 */
const PRECISOES_CONFIAVEIS = new Set(["exact", "high"]);

const ROTULO_PRECISAO: Record<string, string> = {
  exact: "Número exato",
  high: "Ponto próximo",
  medium: "Aproximado",
  low: "Só a rua",
  unknown: "Não informado",
};

export interface ConfirmacaoNoMapaProps {
  /** Endereco resolvido pelo autocomplete/CEP; `null` = operador nao escolheu sugestao. */
  geo: GeoAddress | null;
  /** Rotulo da parada: aparece no texto e no `alt` da imagem. */
  lado: "coleta" | "entrega";
  className?: string;
}

/**
 * Confirmacao visual antes de salvar a parada (MB-036 / etapa 55 do plano Google).
 *
 * O operador escolhe a sugestao do autocomplete, mas ate aqui nao via **onde** o
 * pino caiu: o endereco que vai para a cotacao (`stopCoordinates`) e o ponto
 * roteavel devolvido pelo provedor, nao o texto digitado. Um numero com precisao
 * `low` no meio da rua so aparece como erro na hora da coleta.
 *
 * A imagem vem do `geo-gateway` (`useStaticMap`), entao respeita o provedor de
 * `geo_settings` e entra no orcamento de mapa como as outras chamadas.
 */
export function ConfirmacaoNoMapa({ geo, lado, className }: ConfirmacaoNoMapaProps) {
  const mapa = useStaticMap();
  const ponto = geo ? resolveDeliveryPoint(geo) : null;
  const precisao = geo?.precision ?? "unknown";
  const confiavel = PRECISOES_CONFIAVEIS.has(precisao);
  const temPontoRoteavel = Boolean(geo?.routable_point?.lat != null && geo?.routable_point?.lng != null);

  const lat = ponto?.lat;
  const lng = ponto?.lng;
  const { mutate } = mapa;

  useEffect(() => {
    if (lat == null || lng == null) return;
    mutate({
      center: { lat, lng },
      zoom: 16,
      width: 360,
      height: 200,
      markers: [{ lat, lng, color: "e11d48", label: "a" }],
    });
  }, [lat, lng, mutate]);

  if (!ponto) return null;

  const rotulo = lado === "coleta" ? "coleta" : "entrega";

  return (
    <div className={cn("space-y-1.5", className)} data-testid={`confirmacao-mapa-${lado}`}>
      <div className="flex flex-wrap items-center gap-1.5">
        <MapPin className="h-3 w-3 text-info" aria-hidden="true" />
        <span className="text-xs text-muted-foreground">
          Confira onde o motorista vai parar na {rotulo}
        </span>
        <Badge variant="outline" className={cn("text-xs py-0", confiavel ? "text-success border-success" : "text-warning border-warning")}>
          {confiavel ? <CheckCircle2 className="h-2.5 w-2.5 mr-1" aria-hidden="true" /> : <AlertTriangle className="h-2.5 w-2.5 mr-1" aria-hidden="true" />}
          {ROTULO_PRECISAO[precisao] ?? precisao}
        </Badge>
      </div>
      <StaticMapImage
        image={mapa.data?.image ?? null}
        width={mapa.data?.width ?? 360}
        height={mapa.data?.height ?? 200}
        alt={`Mapa do ponto de ${rotulo}: ${geo?.formatted ?? ""}`}
        carregando={mapa.isPending}
      />
      {!confiavel && (
        <p className="text-xs text-warning" role="status">
          O provedor não localizou o número exato. Confira o pino e, se estiver errado, ajuste o
          número ou o complemento antes de salvar.
        </p>
      )}
      {temPontoRoteavel && (
        <p className="text-xs text-muted-foreground">
          O pino é o ponto de parada do veículo (onde a rua é acessível), não o centro do imóvel.
        </p>
      )}
    </div>
  );
}
