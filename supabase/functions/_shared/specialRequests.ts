// ============================================================================
// Matriz oficial de Special Requests × serviceType (Lalamove v3 BR).
//
// FONTE ÚNICA. Antes existiam duas matrizes incompatíveis: a da tela
// (`src/lib/lalamoveCatalog.ts`) e uma cópia dentro de `lalamove-api` com
// serviceTypes inexistentes no catálogo BR (`MOTORCYCLE`, `MPV`, `TRUCK175`) e
// códigos fora da matriz oficial (`HELP_BUY`, `TOLL_FEE`, `ROUND_TRIP`,
// `DOOR_TO_DOOR`, `MOVING_SERVICE`, `LOADING_SERVICE`). Resultado: em CAR, VAN,
// UV_FIORINO e TRUCK330 todo extra escolhido na tela era descartado antes da
// cotação — o preço saía sem o extra e o motorista chegava sem o combinado.
//
// `src/lib/__tests__/lalamoveSpecialRequests.parity.test.ts` garante que este
// mapa e o do catálogo continuem idênticos.
// ============================================================================

export const SPECIAL_REQUESTS_BY_SERVICE: Readonly<Record<string, readonly string[]>> = {
  LALAGO: ['THERMAL_BAG_1', 'RETURN', 'WAITING_TIME_030MIN', 'WAITING_TIME_060MIN', 'WAITING_TIME_1'],
  LALAPRO: ['THERMAL_BAG_1', 'RETURN', 'WAITING_TIME_030MIN', 'WAITING_TIME_060MIN', 'WAITING_TIME_1'],
  LALAGOFOUR: ['RENTAL_TIME_1HR', 'RENTAL_TIME_2HR', 'RENTAL_TIME_3HR', 'RENTAL_TIME_4HR'],
  CAR: [
    'RETURN', 'WAITING_TIME_030MIN', 'WAITING_TIME_060MIN', 'WAITING_TIME_1',
    'LOADING_1DRIVER_MAX030MIN', 'LOADING_1DRIVER_MAX060MIN', 'LOADING_1DRIVER_MAX120MIN', 'LOADING_1DRIVER_MAX180MIN',
  ],
  CARFOURH: ['HOURLY_RENTAL_1', 'HOURLY_RENTAL_2', 'HOURLY_RENTAL_3', 'HOURLY_RENTAL_4', 'RENTAL_TIME_1HR', 'RENTAL_TIME_2HR', 'RENTAL_TIME_3HR', 'RENTAL_TIME_4HR'],
  HATCHBACK: [
    'RETURN', 'WAITING_TIME_030MIN', 'WAITING_TIME_060MIN', 'WAITING_TIME_1',
    'LOADING_1DRIVER_MAX030MIN', 'LOADING_1DRIVER_MAX060MIN', 'LOADING_1DRIVER_MAX120MIN', 'LOADING_1DRIVER_MAX180MIN',
  ],
  HATCHFOURH: ['HOURLY_RENTAL_1', 'HOURLY_RENTAL_2', 'HOURLY_RENTAL_3', 'HOURLY_RENTAL_4', 'RENTAL_TIME_1HR', 'RENTAL_TIME_2HR', 'RENTAL_TIME_3HR', 'RENTAL_TIME_4HR'],
  UV_FIORINO: [
    'WAITING_TIME_030MIN', 'WAITING_TIME_060MIN', 'WAITING_TIME_1',
    'LOADING_1DRIVER_MAX030MIN', 'LOADING_1DRIVER_MAX060MIN', 'LOADING_1DRIVER_MAX120MIN', 'LOADING_1DRIVER_MAX180MIN',
    'REFRIGERATED_VEHICLE', 'INSULATED_VEHICLE', 'FROZEN_VEHICLE',
  ],
  UV_4H: ['RENTAL_TIME_1HR', 'RENTAL_TIME_2HR', 'RENTAL_TIME_3HR', 'RENTAL_TIME_4HR'],
  VAN: [
    'WAITING_TIME_030MIN', 'WAITING_TIME_060MIN', 'WAITING_TIME_1',
    'LOADING_1DRIVER_MAX030MIN', 'LOADING_1DRIVER_MAX060MIN', 'LOADING_1DRIVER_MAX120MIN', 'LOADING_1DRIVER_MAX180MIN',
    'LOADING_1DRIVER1HELPER', 'LOADING_1DRIVER1HELPER_MAX060MIN', 'LOADING_1DRIVER1HELPER_MAX120MIN', 'LOADING_1DRIVER1HELPER_MAX180MIN',
  ],
  VANFOURH: ['HOURLY_RENTAL_1', 'HOURLY_RENTAL_2', 'HOURLY_RENTAL_3', 'HOURLY_RENTAL_4', 'RENTAL_TIME_1HR', 'RENTAL_TIME_2HR', 'RENTAL_TIME_3HR', 'RENTAL_TIME_4HR'],
  TRUCK330: [
    'WAITING_TIME_030MIN', 'WAITING_TIME_060MIN', 'WAITING_TIME_1',
    'LOADING_1DRIVER_MAX030MIN', 'LOADING_1DRIVER_MAX060MIN', 'LOADING_1DRIVER_MAX120MIN', 'LOADING_1DRIVER_MAX180MIN',
    'LOADING_1DRIVER1HELPER', 'LOADING_1DRIVER1HELPER_MAX060MIN', 'LOADING_1DRIVER1HELPER_MAX120MIN', 'LOADING_1DRIVER1HELPER_MAX180MIN',
    'HOUSE_MOVING_MAX120MIN', 'HOUSE_MOVING_MAX180MIN', 'HOUSE_MOVING_MAX240MIN',
  ],
  TRUCK3_5T: [
    'LOADING_1DRIVER_MAX030MIN', 'LOADING_1DRIVER_MAX060MIN', 'LOADING_1DRIVER_MAX120MIN', 'LOADING_1DRIVER_MAX180MIN',
    'LOADING_1DRIVER1HELPER', 'LOADING_1DRIVER1HELPER_MAX060MIN', 'LOADING_1DRIVER1HELPER_MAX120MIN', 'LOADING_1DRIVER1HELPER_MAX180MIN',
  ],
  TRUCK_6H: [
    'LOADING_1DRIVER1HELPER', 'LOADING_1DRIVER1HELPER_MAX060MIN', 'LOADING_1DRIVER1HELPER_MAX120MIN', 'LOADING_1DRIVER1HELPER_MAX180MIN',
    'RENTAL_TIME_1HR', 'RENTAL_TIME_2HR', 'RENTAL_TIME_3HR', 'RENTAL_TIME_4HR',
  ],
};

/**
 * Chaves da matriz, na ordem do objeto. A tela e a edge precisam concordar:
 * o teste de paridade (`lalamoveSpecialRequests.parity.test.ts`) compara esta
 * lista com a do catalogo e reprova quando alguem mexe so de um lado.
 */
export const SERVICE_TYPES: readonly string[] = Object.keys(SPECIAL_REQUESTS_BY_SERVICE);

/** Todos os códigos que existem em pelo menos um serviceType do catálogo BR. */
const TODOS_OS_CODIGOS: ReadonlySet<string> = new Set(
  Object.values(SPECIAL_REQUESTS_BY_SERVICE).flat(),
);

export function isKnownServiceType(serviceType: string): boolean {
  return serviceType in SPECIAL_REQUESTS_BY_SERVICE;
}

export interface SanitizedSpecialRequests {
  clean: string[];
  /** Tudo o que saiu: desconhecidos e incompatíveis. */
  dropped: string[];
  /**
   * Item 252: códigos que existem no catálogo BR mas não valem para este
   * serviceType. Diferente de `dropped`, aqui a cotação é RECUSADA com 400 -
   * o operador escolheu um extra que não vai junto (ex.: ajudante em CAR).
   */
  incompatible: string[];
  /** Motivo legível quando a entrada é recusada por inteiro. */
  error?: string;
}

/**
 * Mantém só os special requests válidos para `serviceType`.
 *
 * Um código desconhecido é DESCARTADO (com log no chamador), não lançado: pedido
 * criado por integração externa (Bitrix24/n8n) pode carregar código antigo e
 * perder a cotação inteira seria pior que seguir sem o extra.
 *
 * serviceType fora do catálogo é erro de entrada — antes era repassado tal qual
 * e a Lalamove recusava a cotação com 422.
 */
export function sanitizeSpecialRequests(
  serviceType: string,
  requested?: readonly string[],
): SanitizedSpecialRequests {
  if (!isKnownServiceType(serviceType)) {
    return {
      clean: [],
      dropped: [],
      incompatible: [],
      error: `serviceType "${serviceType}" não existe no catálogo Lalamove BR.`,
    };
  }
  if (!requested?.length) return { clean: [], dropped: [], incompatible: [] };
  const allowed = SPECIAL_REQUESTS_BY_SERVICE[serviceType];
  const clean: string[] = [];
  const dropped: string[] = [];
  const incompatible: string[] = [];
  for (const sr of requested) {
    if (allowed.includes(sr)) {
      clean.push(sr);
    } else {
      dropped.push(sr);
      if (TODOS_OS_CODIGOS.has(sr)) incompatible.push(sr);
    }
  }
  return { clean, dropped, incompatible };
}
