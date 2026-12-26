/**
 * Desfecho do job na fila. Nenhuma falha aqui pode lancar: o job ja executou, e
 * cair no `mark_job_failed` o reenfileiraria, repetindo o aviso ao destinatario.
 */
import { erroTransitorio, type ErroDeBanco, repetirSeTransitorio } from '../_shared/dbError.ts';
import { logger } from '../_shared/logger.ts';

type RespostaCas = { data: unknown; error: ErroDeBanco };

function registrar(jobId: string, desfecho: string, { data, error }: RespostaCas): void {
  if (error) {
    logger.error(
      `[JobWorker] Job ${jobId} nao marcado como ${desfecho}; segue em PROCESSING e o dispatcher o reenfileira: ${error.message}`,
    );
  } else if (data === false) {
    // `warn` nao sai em producao (ver _shared/logger.ts).
    logger.error(
      `[JobWorker] Job ${jobId} nao marcado como ${desfecho}: saiu de PROCESSING (cancelado, reenfileirado ou ja encerrado)`,
    );
  }
}

export async function concluirJob(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  jobId: string,
  result: unknown,
  esperaMs?: number,
): Promise<void> {
  const marcar = (p_result: unknown) =>
    repetirSeTransitorio<RespostaCas>(
      () => supabase.rpc('mark_job_completed', { p_job_id: jobId, p_result }),
      esperaMs,
    );
  let resposta = await marcar(result);
  // Resultado recusado pelo jsonb nao pode deixar o job preso em PROCESSING.
  if (resposta.error && !erroTransitorio(resposta.error)) resposta = await marcar(null);
  registrar(jobId, 'concluido', resposta);
}

export async function falharJob(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  jobId: string,
  mensagem: string,
  stack?: string,
): Promise<void> {
  // Sem repetir: `mark_job_failed` nao e idempotente, cada chamada conta uma tentativa.
  const resposta: RespostaCas = await supabase.rpc('mark_job_failed', {
    p_job_id: jobId,
    p_error_message: mensagem,
    p_error_stack: stack,
  });
  registrar(jobId, 'falho', resposta);
}
