/**
 * J-03: a normalizacao do status na borda da `lalamove-api` morava dentro do
 * `index.ts`, e o unico teste dela reimplementava a regra (`statusDaBorda`) e
 * conferia o proprio texto do fonte. As duas coisas passavam mesmo com a borda
 * quebrada. Extraida para ca, o teste exercita ESTA funcao.
 *
 * Construir `new Response(corpo, { status: 204 })` LANCA. O 204 vem da UAPI em
 * cancel e em change-driver, depois de o pedido ja ter sido cancelado/alterado:
 * se ele chegasse ao construtor, o erro viraria "Internal server error" e o
 * operador cancelaria de novo. Por isso 204 sai como 200 com o corpo JSON.
 */
export function statusDaBorda(statusDoUpstream: number | undefined): number {
  if (statusDoUpstream === 204) return 200;
  return statusDoUpstream || 200;
}
