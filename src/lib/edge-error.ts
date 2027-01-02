import { FunctionsHttpError } from '@supabase/supabase-js';

export interface EdgeFieldError {
  field: string;
  message: string;
  code?: string;
}

export interface EdgeErrorInfo {
  code: string;
  message: string;
  fields: EdgeFieldError[];
  /** Body cru da edge — algumas respostas trazem dados extras (`orderId`, `shareLink`). */
  raw?: Record<string, unknown>;
}

/**
 * E015: a Lalamove fora do ar ou desligada pela operacao. A chamada nem saiu, e o
 * operador precisa saber quando tentar de novo.
 */
function lalamoveIndisponivel(body: Record<string, unknown>): EdgeErrorInfo | null {
  const code = body.circuito_aberto ? 'circuito_aberto' : body.integracao_desativada ? 'integracao_desativada' : null;
  if (!code) return null;
  const espera = /tente em (\d+)s/.exec(String(body.error ?? ''))?.[1];
  const quando =
    code === 'integracao_desativada'
      ? 'A operação desligou a integração; tente mais tarde.'
      : `Tente novamente em ${espera ? `cerca de ${espera} segundos` : 'instantes'}.`;
  return {
    code,
    message: `A Lalamove está indisponível no momento. ${quando} O que você preencheu continua na tela.`,
    fields: [],
    raw: body,
  };
}

/**
 * Normaliza o erro de uma Edge Function para o formato único de erro
 * (`{ error: { code, message, fields } }`).
 *
 * - `FunctionsHttpError`: lê `error.context.json()` (o body da resposta).
 * - Caso o body siga o formato único, devolve `{ code, message, fields }`.
 * - Qualquer outro caso devolve `null` (o chamador mantém o fallback atual).
 */
export async function parseEdgeError(error: unknown): Promise<EdgeErrorInfo | null> {
  if (!(error instanceof FunctionsHttpError)) return null;

  let body: unknown;
  try {
    body = await error.context.json();
  } catch {
    return null;
  }

  if (!body || typeof body !== 'object') return null;
  const indisponivel = lalamoveIndisponivel(body as Record<string, unknown>);
  if (indisponivel) return indisponivel;
  const err = (body as { error?: unknown }).error;

  // Formato legado das edges mais antigas: `{ error: 'texto', message?: 'detalhe' }`
  // (ex.: `lalamove-uapi` responde 401 com `error: 'No active UAPI session'`).
  // Sem tratar isso, o operador via só "Edge Function returned a non-2xx status code".
  if (typeof err === 'string' && err.trim()) {
    const legacy = body as { message?: unknown; code?: unknown };
    return {
      // Item 844: algumas edges respondem `{ error: 'texto', code: 'X', orderId: 'Y' }`
      // no topo do body. Antes o codigo virava sempre LEGACY_ERROR e o chamador
      // perdia como tratar o caso (ex.: pedido cobrado e nao gravado).
      code: typeof legacy.code === 'string' && legacy.code.trim() ? legacy.code : 'LEGACY_ERROR',
      message:
        typeof legacy.message === 'string' && legacy.message.trim()
          ? legacy.message
          : err.trim(),
      fields: [],
      raw: body as Record<string, unknown>,
    };
  }

  if (!err || typeof err !== 'object') return null;

  const e = err as { code?: unknown; message?: unknown; fields?: unknown };
  return {
    code: typeof e.code === 'string' ? e.code : 'UNKNOWN',
    raw: body as Record<string, unknown>,
    message: typeof e.message === 'string' ? e.message : 'Erro na Edge Function',
    fields: Array.isArray(e.fields)
      ? (e.fields as EdgeFieldError[]).filter(
          (f) => f && typeof f === 'object' && typeof f.field === 'string',
        )
      : [],
  };
}

/**
 * Etapa 140: mensagem de erro para toast, em um lugar so.
 *
 * Antes cada tela repetia `err instanceof Error ? err.message : 'Erro desconhecido'`,
 * e quando a causa era uma Edge Function o operador via so "Edge Function returned a
 * non-2xx status code" -- sem o motivo que a funcao devolveu no body. Aqui o body da
 * edge vence, depois a mensagem do `Error`, e o texto generico e o ultimo recurso.
 *
 * Fonte unica: quem precisa de mensagem para o operador chama esta funcao.
 */
export async function mensagemDeErro(error: unknown, padrao = 'Não foi possível concluir a operação'): Promise<string> {
  const edge = await parseEdgeError(error);
  if (edge) return formatEdgeError(edge);
  if (error instanceof Error && error.message.trim()) return error.message;
  if (typeof error === 'string' && error.trim()) return error;
  return padrao;
}

/**
 * Gera a mensagem de erro para toast a partir de um `EdgeErrorInfo`.
 * Se houver `fields`, destaca o primeiro campo (`field: message`); senão usa `message`.
 */
export function formatEdgeError(info: EdgeErrorInfo): string {
  if (info.fields.length > 0) {
    const f = info.fields[0];
    return `${f.field}: ${f.message}`;
  }
  return info.message;
}
