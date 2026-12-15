/**
 * Rascunho retomavel do novo pedido (UX-120/UX-121/UX-122).
 *
 * Fica no `sessionStorage`, nao no `localStorage`: o rascunho carrega nome,
 * telefone e endereco de terceiros (LGPD), entao ele morre quando a aba fecha
 * em vez de ficar no disco ate alguem limpar. `sessionStorage` sobrevive a um
 * F5/recarregamento — que e o caso que apaga o pedido hoje — e a um reload
 * acidental.
 *
 * TTL curto: rascunho com 12 h e dado velho; restaurar seria pior que pedir
 * para digitar de novo (a cotacao e a praca ja mudaram).
 */

const CHAVE = 'lalamove:newOrderDraft';

/** Prefiro de chaves de rascunho — a limpeza de logout varre por este prefixo (UX-121). */
const PREFIXO_RASCUNHO = 'lalamove:';
const SUFIXO_RASCUNHO = 'draft';

export const TTL_RASCUNHO_MS = 12 * 60 * 60 * 1000;
export const VERSAO_RASCUNHO = 1;

export interface RascunhoPedido {
  versao: number;
  salvoEm: number;
  form: Record<string, unknown>;
  pickupGeo: unknown;
  deliveryGeo: unknown;
}

function armazem(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    // Navegador com storage bloqueado (modo restrito/iframe): sem rascunho, sem erro.
    return null;
  }
}

/** Descarta o rascunho quando a versao do shape ou o TTL nao batem. */
function valido(dado: unknown, agora: number): dado is RascunhoPedido {
  if (!dado || typeof dado !== 'object') return false;
  const r = dado as Partial<RascunhoPedido>;
  if (r.versao !== VERSAO_RASCUNHO) return false;
  if (typeof r.salvoEm !== 'number' || !Number.isFinite(r.salvoEm)) return false;
  if (agora - r.salvoEm > TTL_RASCUNHO_MS) return false;
  return !!r.form && typeof r.form === 'object';
}

export function lerRascunhoPedido(agora = Date.now()): RascunhoPedido | null {
  const store = armazem();
  if (!store) return null;
  try {
    const cru = store.getItem(CHAVE);
    if (!cru) return null;
    const dado: unknown = JSON.parse(cru);
    if (!valido(dado, agora)) {
      store.removeItem(CHAVE);
      return null;
    }
    return dado;
  } catch {
    // JSON corrompido: apaga e segue sem rascunho.
    try {
      store.removeItem(CHAVE);
    } catch {
      /* storage indisponivel */
    }
    return null;
  }
}

/** Grava e devolve o instante do salvamento (0 quando o storage nao esta disponivel). */
export function salvarRascunhoPedido(
  rascunho: Pick<RascunhoPedido, 'form' | 'pickupGeo' | 'deliveryGeo'>,
  agora = Date.now(),
): number {
  const store = armazem();
  if (!store) return 0;
  const dado: RascunhoPedido = {
    versao: VERSAO_RASCUNHO,
    salvoEm: agora,
    form: rascunho.form,
    pickupGeo: rascunho.pickupGeo ?? null,
    deliveryGeo: rascunho.deliveryGeo ?? null,
  };
  try {
    store.setItem(CHAVE, JSON.stringify(dado));
    return agora;
  } catch {
    // Quota cheia: o pedido segue sem rascunho.
    return 0;
  }
}

export function limparRascunhoPedido(): void {
  const store = armazem();
  if (!store) return;
  try {
    store.removeItem(CHAVE);
  } catch {
    /* storage indisponivel */
  }
}

/**
 * UX-121: o logout nao pode deixar dado de terceiro para o proximo login.
 * Varre os dois storages porque uma versao anterior do app pode ter gravado no
 * `localStorage`.
 */
export function limparRascunhosDePedido(): void {
  for (const store of [seguro(() => window.sessionStorage), seguro(() => window.localStorage)]) {
    if (!store) continue;
    try {
      const chaves: string[] = [];
      for (let i = 0; i < store.length; i++) {
        const chave = store.key(i);
        if (
          chave &&
          chave.startsWith(PREFIXO_RASCUNHO) &&
          chave.toLowerCase().endsWith(SUFIXO_RASCUNHO)
        ) {
          chaves.push(chave);
        }
      }
      for (const chave of chaves) store.removeItem(chave);
    } catch {
      /* storage indisponivel */
    }
  }
}

function seguro(obter: () => Storage): Storage | null {
  try {
    return obter();
  } catch {
    return null;
  }
}
