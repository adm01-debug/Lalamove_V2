/**
 * Situação da Lalamove vinda do servidor.
 *
 * Antes isso era uma flag no `localStorage` (`lalamove_configured`). O problema
 * era duplo: nada a gravava, então cada navegador podia "achar" uma coisa
 * diferente, e o sinal só existia dentro da aba. Agora o estado é o resultado
 * real de `check-external-api` (a mesma sonda que o painel de saúde usa) e fica
 * na memória do módulo, compartilhado por todas as telas.
 *
 * `credentialMissing` só é ligado quando o backend responde explicitamente que
 * não há credencial — queda de rede, timeout ou 5xx continuam tentando, porque
 * o erro real precisa aparecer na tela com botão de nova tentativa.
 */

let credentialMissing = false;
const listeners = new Set<() => void>();

export function isLalamoveConfigured(): boolean {
  return !credentialMissing;
}

/** Marca o que o servidor respondeu. `true` só quando falta credencial. */
export function setLalamoveCredentialMissing(falta: boolean): void {
  if (credentialMissing === falta) return;
  credentialMissing = falta;
  listeners.forEach((fn) => fn());
}

/**
 * Traduz a resposta de `check-external-api` para "falta credencial".
 * Status `down`/`degraded` com mensagem de credencial ausente conta como falta;
 * todo o resto (ok, degraded por instabilidade, down por rede) mantém a tentativa.
 */
export function applyLalamoveHealth(status?: string | null, message?: string | null): void {
  const texto = (message ?? '').toLowerCase();
  const falaDeCredencial =
    texto.includes('credencia') ||
    texto.includes('credential') ||
    texto.includes('not configured') ||
    texto.includes('nao configurad') ||
    texto.includes('não configurad');
  setLalamoveCredentialMissing(
    (status === 'down' || status === 'degraded') && falaDeCredencial,
  );
}

/** Assina mudanças para hooks de UI reagirem. Devolve a função de cancelar. */
export function subscribeLalamoveConfigured(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** Só para teste: devolve o estado inicial. */
export function resetLalamoveConfigured(): void {
  credentialMissing = false;
  listeners.clear();
}