/**
 * Habilita o cadastro externo (ação `external-companies` da Edge Function) e a
 * página /external-data.
 *
 * A chave herdada `bitrix24_configured` é lida só como fallback: quem já tinha
 * desligado o cadastro explicitamente continua desligado até gravar a chave nova.
 */

const EXTERNAL_DATA_ENABLED_KEY = 'external_data_enabled';
const LEGACY_BITRIX_CONFIGURED_KEY = 'bitrix24_configured';

export function isExternalDataEnabled(): boolean {
  try {
    const atual = localStorage.getItem(EXTERNAL_DATA_ENABLED_KEY);
    if (atual !== null) return atual !== 'false';
    return localStorage.getItem(LEGACY_BITRIX_CONFIGURED_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function setExternalDataEnabled(value: boolean): void {
  try {
    localStorage.setItem(EXTERNAL_DATA_ENABLED_KEY, value ? 'true' : 'false');
    localStorage.removeItem(LEGACY_BITRIX_CONFIGURED_KEY);
  } catch {
    // ignore
  }
}
