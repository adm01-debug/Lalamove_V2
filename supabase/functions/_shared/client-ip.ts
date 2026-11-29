/**
 * IP real do chamador, lido da PRÓPRIA requisição.
 *
 * O navegador não tem como saber o IP dele (`useDeviceDetection` mandava
 * `0.0.0.0` fixo) e, pior, o valor vinha no corpo: quem chamasse a função
 * direto registrava qualquer IP na trilha de auditoria.
 *
 * `x-forwarded-for` pode ter vários saltos (`cliente, proxy1, proxy2`); o
 * primeiro é o cliente. Quando vazio — chamada a partir de outro servidor ou
 * de um teste local — devolvemos `null` em vez de inventar um endereço.
 */
export function clientIpFrom(req: Request): string | null {
  const forwarded = req.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  if (first) return first;
  const cf = req.headers.get("cf-connecting-ip")?.trim();
  if (cf) return cf;
  const real = req.headers.get("x-real-ip")?.trim();
  return real || null;
}
