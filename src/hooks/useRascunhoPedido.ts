import { useEffect, useState } from 'react';
import type { GeoAddress } from '@/hooks/useGeoSearch';
import {
  limparRascunhoPedido,
  salvarRascunhoPedido,
} from '@/lib/rascunhoPedido';

/** Tempo de digitacao sem alteracao antes de gravar o rascunho. */
const DEBOUNCE_MS = 800;

interface Args {
  form: Record<string, unknown>;
  pickupGeo: GeoAddress | null;
  deliveryGeo: GeoAddress | null;
  /** Falso enquanto o pedido esta sendo cotado/criado: nao faz sentido rascunhar. */
  ativo: boolean;
  /** `true` quando o formulario difere do estado inicial (UX-122). */
  sujo: boolean;
}

/**
 * Grava o rascunho do pedido com debounce e expoe o instante do ultimo
 * salvamento para o rodape `aria-live` (UX-122).
 */
export function useRascunhoPedido({ form, pickupGeo, deliveryGeo, ativo, sujo }: Args) {
  const [salvoEm, setSalvoEm] = useState<number | null>(null);

  useEffect(() => {
    if (!ativo || !sujo) return;
    const timer = setTimeout(() => {
      const quando = salvarRascunhoPedido({ form, pickupGeo, deliveryGeo });
      if (quando) setSalvoEm(quando);
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [form, pickupGeo, deliveryGeo, ativo, sujo]);

  return {
    // Derivado, nao guardado: quando o formulario volta ao inicial o indicador
    // some sem precisar de setState dentro de efeito.
    rascunhoSalvoEm: ativo && sujo ? salvoEm : null,
    esquecerRascunho() {
      limparRascunhoPedido();
      setSalvoEm(null);
    },
  };
}
