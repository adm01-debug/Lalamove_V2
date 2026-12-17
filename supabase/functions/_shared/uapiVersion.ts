/**
 * Versao do portal web da Lalamove que a edge finge ser ao falar com a UAPI.
 *
 * Item 556: estava fixa em 5.37.0 em dois arquivos (`lalamove-uapi` e
 * `lalamove-token-refresh/uapi-direct`). Versao antiga e um dos sinais que a
 * Lalamove usa para recusar login no portal, e manter duas copias garantia que
 * uma delas fosse esquecida no proximo incremento. Aqui fica a unica fonte.
 *
 * A versao pode ser trocada por env (`LALAMOVE_APP_VERSION`) sem deploy de
 * codigo, para quando a Lalamove incrementar de novo. `revision` e sempre a
 * versao sem os pontos (5.79.1 -> 57901).
 */

const VERSAO_PADRAO = '5.79.1';

/** Formato estrito: 1 a 3 numeros separados por ponto. Qualquer outra coisa cai no padrao. */
function normalizarVersao(bruta: string | undefined | null): string {
  const texto = (bruta ?? '').trim();
  return /^\d{1,3}(\.\d{1,3}){1,2}$/.test(texto) ? texto : VERSAO_PADRAO;
}

export function appVersion(): string {
  let doEnv: string | undefined;
  try {
    doEnv = Deno.env.get('LALAMOVE_APP_VERSION');
  } catch {
    doEnv = undefined;
  }
  return normalizarVersao(doEnv);
}

/**
 * `revision` da UAPI: MAJOR + MINOR(2) + PATCH(2), sempre 5 digitos.
 * E o formato que o portal enviava antes: 5.37.0 -> 53700, 5.79.1 -> 57901.
 * (Concatenar so removendo os pontos daria 5370 e 5791, com um digito a menos.)
 */
export function appRevision(versao = appVersion()): string {
  const [major = '0', minor = '0', patch = '0'] = versao.split('.');
  return `${major}${minor.padStart(2, '0')}${patch.padStart(2, '0')}`;
}