import { Badge } from '@/components/ui/badge';
import { Camera, ExternalLink } from 'lucide-react';
import type { Stop, StopProof } from './tipos';

interface DeliveryProofsData {
  stopsData: Stop[] | undefined;
  proofsData: StopProof[] | undefined;
}

export function DeliveryProofsSection({ stopsData, proofsData }: DeliveryProofsData) {
  const provaDaParada = (stop: Stop) =>
    stop.lalamove_stop_proofs?.[0] ?? proofsData?.find((p) => p.stop_id === stop.id);
  return (
    <>
      {/* POD/POP - Provas de Entrega */}
      {stopsData &&
        stopsData.length > 0 &&
        (stopsData as Stop[]).some(
          (s) =>
            s.pod_image_url ||
            provaDaParada(s)?.pod_image_url ||
            provaDaParada(s)?.pop_image_url,
        ) && (
          <div className="glass-card p-4 rounded-lg">
            <h3 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
              <Camera aria-hidden="true" className="w-4 h-4" />
              Provas de Entrega
            </h3>
            <div className="grid grid-cols-2 gap-3">
              {(stopsData as Stop[]).map((stop) => {
                const proof = provaDaParada(stop);
                const imgUrl = proof?.pod_image_url ?? proof?.pop_image_url ?? stop.pod_image_url;
                if (!imgUrl) return null;
                const isPickup = stop.stop_index === 0 || !!proof?.pop_image_url;
                const status = isPickup
                  ? proof?.pop_status
                  : (proof?.pod_status ?? stop.pod_status);
                const timestamp = isPickup
                  ? proof?.pop_picked_up_at
                  : (proof?.pod_delivered_at ?? stop.pod_delivered_at);
                return (
                  <div key={stop.id} className="space-y-1.5">
                    <Badge variant="secondary" size="sm">
                      {isPickup ? 'Coleta (POP)' : `Entrega ${stop.stop_index} (POD)`}
                    </Badge>
                    <a
                      href={imgUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${isPickup ? 'Coleta (POP)' : `Entrega ${stop.stop_index} (POD)`} - abre em nova aba`}
                    >
                      <img
                        src={imgUrl}
                        alt={`Prova - Parada ${stop.stop_index}`}
                        className="w-full h-32 object-cover rounded-lg border border-border/50 hover:opacity-80 transition-opacity cursor-pointer"
                        loading="lazy"
                        decoding="async"
                        width={320}
                        height={128}
                      />
                      {/* UX-156: avisa que a foto abre fora da tela */}
                      <span className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <ExternalLink className="h-3 w-3" aria-hidden="true" /> Abre em nova aba
                      </span>
                    </a>
                    {timestamp && (
                      <p className="text-xs text-muted-foreground">
                        {new Date(timestamp).toLocaleString('pt-BR')}
                      </p>
                    )}
                    {status && (
                      <Badge
                        variant={
                          status.toLowerCase() === 'delivered' ||
                          status.toLowerCase() === 'picked_up'
                            ? 'success'
                            : 'muted'
                        }
                        size="sm"
                      >
                        {status}
                      </Badge>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
    </>
  );
}
