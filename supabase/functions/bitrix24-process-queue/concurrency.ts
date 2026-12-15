// Etapa 199 (B-017): duas correções de concorrência na fila do Bitrix24.
//
// 1) Refresh de token. O Bitrix24 invalida o `refresh_token` anterior a cada
//    troca: dois refreshes simultâneos com o mesmo valor fazem um deles ser
//    recusado e derrubam a integração até alguém reconectar à mão. O update
//    passa a ser condicional ao `expires_at` lido (compare-and-swap); se não
//    voltar linha é porque outra execução renovou primeiro — então relê o
//    token em vez de renovar de novo.
//
// 2) Atividade duplicada. A fila é lida sem claim (sync_status só muda no
//    fim), então duas execuções sobrepostas processam as mesmas linhas e
//    criam duas atividades iguais no histórico do negócio. Antes de criar a
//    atividade, confere se o deal já tem uma atividade dessa mesma transição
//    de status; se já criou, reaproveita o registro em vez de duplicar.

export interface BitrixActivityRow {
  deal_id: number;
  activity_type: string;
  subject: string;
}

/** O que fazer com o registro de atividade antes de chamar crm.activity.add. */
export type PlanoAtividade =
  | { criar: true; type: string; subject: string }
  | { criar: false; motivo: "ja-registrada" };

export function subjectStatusNovo(status: string): string {
  return `Status atualizado: ${status}`;
}

/**
 * Decide se a atividade de mudança de status já existe no negócio.
 * O mesmo `subject` só aparece uma vez por deal: a atividade não guarda o
 * status anterior, então a transição é identificada pelo status de destino.
 */
export function planejarAtividade(
  dealId: number,
  status: string,
  existentes: BitrixActivityRow[],
): PlanoAtividade {
  const subject = subjectStatusNovo(status);
  const jaTem = existentes.some((a) =>
    Number(a.deal_id) === Number(dealId) &&
    a.activity_type === "auto_status_update" &&
    a.subject === subject
  );
  if (jaTem) return { criar: false, motivo: "ja-registrada" };
  return { criar: true, type: "auto_status_update", subject };
}

/** Recorte do client do Supabase que os helpers precisam (update condicional). */
export interface ClienteDeEscrita {
  from: (t: string) => {
    update: (v: Record<string, unknown>) => {
      eq: (c: string, v: string) => {
        eq: (
          c: string,
          v: string,
        ) => {
          select: (
            c: string,
          ) => PromiseLike<{ data: unknown[] | null; error: unknown }>;
        };
      };
    };
  };
}

/**
 * Reserva atômica de uma linha da fila (QA-199). O update só vale se a linha
 * ainda estiver `pending`: duas execuções sobrepostas não pegam a mesma linha,
 * porque o `select` de volta vem vazio para quem perdeu a corrida. Quem perde
 * deve pular a linha, e não processá-la.
 */
export async function reservarLinhaDeSync(
  supabase: ClienteDeEscrita,
  id: string,
): Promise<{ reservou: boolean; erro: unknown }> {
  const { data, error } = await supabase
    .from("bitrix24_sync")
    .update({
      sync_status: "processing",
      last_synced_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("sync_status", "pending")
    .select("id");
  return {
    reservou: !error && Array.isArray(data) && data.length > 0,
    erro: error,
  };
}

/**
 * Grava o token renovado só se ninguém renovou antes. Devolve `true` quando
 * este processo ganhou a corrida; `false` quando outra execução já gravou
 * (aí o chamador deve RELER o token, e não renovar de novo).
 */
export async function gravarTokenSeNinguemRenovou(
  supabase: ClienteDeEscrita,
  token: { id: string; expires_at: string },
  renovado: { access_token: string; refresh_token: string; expires_at: string },
): Promise<{ ganhou: boolean; erro: unknown }> {
  const { data, error } = await supabase
    .from("bitrix24_tokens")
    .update({
      access_token: renovado.access_token,
      refresh_token: renovado.refresh_token,
      expires_at: renovado.expires_at,
    })
    .eq("id", token.id)
    .eq("expires_at", token.expires_at)
    .select("id");
  return {
    ganhou: !error && Array.isArray(data) && data.length > 0,
    erro: error,
  };
}
