/**
 * Remetente de e-mail por configuracao.
 *
 * `@resend.dev` so entrega ao dono da conta Resend: mensagem enviada com esse
 * dominio nunca chega a um colaborador ou cliente. Por isso o remetente vem
 * SEMPRE de variavel de ambiente, no dominio oficial, e a ausencia dela vira
 * erro visivel — nunca envio silencioso pelo endereco de teste.
 *
 * Nomes das variaveis (o Coordenador de TI cadastra):
 * - `EMAIL_FROM` — alertas operacionais (`send-notification`, `test-notification`)
 * - `EMAIL_FROM_SEGURANCA` — alerta de novo dispositivo (`new-device-alert`)
 */
export const REMETENTE_PADRAO_ENV = "EMAIL_FROM";
export const REMETENTE_SEGURANCA_ENV = "EMAIL_FROM_SEGURANCA";

/**
 * Devolve o remetente configurado ou lanca erro.
 * O chamador deve tratar como falha do envio (devolver `success: false` ou
 * registrar o erro no registro do alerta) — nunca cair para `@resend.dev`.
 */
export function remetenteObrigatorio(
  nomeDaVariavel: string = REMETENTE_PADRAO_ENV,
  lerEnv: (k: string) => string | undefined = (k) => Deno.env.get(k),
): string {
  const valor = lerEnv(nomeDaVariavel)?.trim();
  if (!valor) {
    throw new Error(
      `Remetente de e-mail nao configurado: defina a variavel ${nomeDaVariavel} com um endereco do dominio oficial.`,
    );
  }
  // Dominio de teste da Resend so entrega ao dono da conta — recusa explicita.
  if (/@resend\.dev>/i.test(valor) || /@resend\.dev$/i.test(valor)) {
    throw new Error(
      `Remetente '${valor}' usa o dominio de teste da Resend e so entrega ao dono da conta. Configure ${nomeDaVariavel} no dominio oficial.`,
    );
  }
  return valor;
}
