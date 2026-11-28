// 204 e 205 são "null body status" no WHATWG: `new Response(corpo, {status})` LANÇA TypeError
// quando o corpo não é nulo. `cancel` (DELETE /v3/orders/{id}) e `change-driver`
// (DELETE /v3/orders/{id}/drivers/{id}) respondem 204 da Lalamove, então esse throw caía no
// catch do handler e devolvia 500 DEPOIS de o cancelamento já ter sido efetuado — o operador
// via erro numa operação que teve sucesso e tendia a cancelar de novo.
//
// A normalização mora aqui, e não solta no handler, para o teste exercitar exatamente o
// código que roda em produção.

export interface RespostaProvedor {
  data?: unknown;
  status?: number;
}

export const CORS_JSON = { "Content-Type": "application/json" } as const;

export function statusSemCorpo(status: number): boolean {
  return status === 204 || status === 205;
}

/**
 * Monta a resposta HTTP final de uma ação da Lalamove API.
 * O corpo JSON é preservado e o status do provedor vai em `upstreamStatus`, para não
 * perder a informação de que o upstream respondeu sem conteúdo.
 */
export function respostaDoProvedor(
  result: RespostaProvedor,
  headers: Record<string, string>,
): Response {
  const statusBruto = result.status || 200;
  const semCorpo = statusSemCorpo(statusBruto);
  return new Response(
    JSON.stringify(semCorpo ? { ...result, upstreamStatus: statusBruto } : result),
    {
      status: semCorpo ? 200 : statusBruto,
      headers: { ...headers, ...CORS_JSON },
    },
  );
}