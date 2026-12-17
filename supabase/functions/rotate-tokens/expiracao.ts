/**
 * Item 888 (J-02): janela de rotacao e calculo da nova validade do token
 * Bitrix24. Errar a janela para baixo deixa a integracao cair no meio do
 * expediente; errar para cima rotaciona sem necessidade e gasta chamada de
 * OAuth (o Bitrix invalida o refresh_token anterior a cada troca).
 */

/** Tokens que expiram dentro desta janela entram na rodada de rotacao. */
export const JANELA_ROTACAO_HORAS = 2;

export function limiteDaJanela(agora: Date = new Date()): string {
  const limite = new Date(agora.getTime());
  limite.setHours(limite.getHours() + JANELA_ROTACAO_HORAS);
  return limite.toISOString();
}

/**
 * `expires_in` do Bitrix vem em segundos a partir de AGORA (nao da expiracao
 * antiga). Valor ausente/zero/invalido cai em 0 -> token nasce vencido e a
 * proxima rodada o pega de novo, em vez de gravar data invalida.
 */
export function novaExpiracao(expiresIn: number, agora: Date = new Date()): string {
  const segundos = Number.isFinite(expiresIn) && expiresIn > 0 ? Math.floor(expiresIn) : 0;
  return new Date(agora.getTime() + segundos * 1000).toISOString();
}
