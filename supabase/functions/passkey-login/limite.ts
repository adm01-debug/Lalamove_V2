import { clientIp } from "../_shared/networkGuard.ts";

/** Quantos desafios um mesmo IP pode pedir na janela. */
export const LIMITE_DESAFIOS_POR_IP = 10;
/** Tamanho da janela deslizante, em segundos. */
export const JANELA_DESAFIOS_SEGUNDOS = 300;

export type ResultadoDesafio = {
  status: 200 | 429 | 500;
  /** Motivo quando `status !== 200`; ausente no sucesso. */
  error?: string;
  /** Desafio gravado; presente só quando `status === 200`. */
  challenge?: string;
};

/**
 * Item 770: pede o desafio ao banco, que conta os pedidos do mesmo IP na janela
 * e so grava quando ha folga. `pedir_desafio_de_passkey` devolve o id quando
 * gravou e `null` quando o limite estourou — o `null` volta em `data`.
 *
 * O IP vem dos cabecalhos do proxy. Sem cabecalho, o banco grava sem contar, de
 * proposito: login legitimo nao pode ser bloqueado por proxy que nao repassa IP.
 */
export async function pedirDesafio(
  rpc: (
    fn: string,
    args: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: unknown }>,
  req: Request,
  novoDesafio: () => string,
): Promise<ResultadoDesafio> {
  const challenge = novoDesafio();
  const { data, error } = await rpc("pedir_desafio_de_passkey", {
    p_ip: clientIp(req.headers),
    p_challenge: challenge,
    p_limite: LIMITE_DESAFIOS_POR_IP,
    p_janela_segundos: JANELA_DESAFIOS_SEGUNDOS,
  });
  if (error) return { status: 500, error: "Falha ao gerar o desafio" };
  if (data === null) {
    return { status: 429, error: "Muitos pedidos de desafio em pouco tempo" };
  }
  return { status: 200, challenge };
}
