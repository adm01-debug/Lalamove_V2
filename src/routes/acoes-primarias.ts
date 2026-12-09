import { Package, type LucideIcon } from 'lucide-react';

/**
 * Etapa 82 (UX-105): acao primaria da rota. O FAB do mobile executa isto em vez
 * de navegar sempre para /map; rota sem entrada aqui nao renderiza FAB. A acao
 * viaja como evento porque quem abre o dialog e a propria pagina.
 */
export interface AcaoPrimaria {
  rotulo: string;
  evento: string;
  icone: LucideIcon;
}

export const ACAO_PRIMARIA_POR_ROTA: Record<string, AcaoPrimaria> = {
  '/orders': { rotulo: 'Novo pedido', evento: 'lalamove:novo-pedido', icone: Package },
};

export function acaoPrimariaDaRota(pathname: string): AcaoPrimaria | null {
  return ACAO_PRIMARIA_POR_ROTA[pathname] ?? null;
}
