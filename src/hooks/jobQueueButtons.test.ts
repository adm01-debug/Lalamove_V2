import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const page = readFileSync(resolve(__dirname, '../pages/JobQueuePage.tsx'), 'utf-8');
const hook = readFileSync(resolve(__dirname, 'useJobQueue.ts'), 'utf-8');

describe('Fila de Jobs nao confirma acao que nao aconteceu (M-085)', () => {
  it('nao existe mais botao de deletar que nao apaga nada', () => {
    expect(page).not.toContain('handleDeleteJob');
    expect(page).not.toContain('Job deletado');
    expect(page).not.toContain('useDeleteJob');
  });

  it('o botao do topo recarrega, nao "processa"', () => {
    expect(page).toContain('Atualizar');
    expect(page).not.toContain('Processar Agora');
    expect(page).not.toContain('jobs processados');
  });

  it('o retry real continua existindo', () => {
    expect(page).toContain('handleRetryJob');
    expect(hook).toContain('export const useRetryJob');
  });

  it('o retry chama a RPC do painel, nao a do job-worker', () => {
    // mark_job_failed so aceita status PROCESSING/PENDING e tem EXECUTE revogado
    // de authenticated: com ela o botao (renderizado para FAILED) nunca funcionava.
    expect(hook).toContain("supabase.rpc('retry_job'");
    expect(hook).not.toContain("supabase.rpc('mark_job_failed'");
    expect(page).toContain("job.status === 'FAILED'");
  });

  it('a assinatura de processQueue nao promete contagem que nao mede', () => {
    expect(hook).not.toContain('return { processed: 0, errors: 0 };');
  });

  it('enfileirar job passa pela RPC com validacao de papel, nao por INSERT direto', () => {
    // job_queue tem RLS de escrita so para service_role: INSERT do browser falhava
    // sempre e o botao nunca existia na tela.
    expect(hook).toContain("supabase.rpc('enfileirar_job'");
    expect(hook).not.toContain("from('job_queue').insert");
    expect(page).toContain('Enfileirar job');
    expect(page).toContain('useAddJob');
    expect(hook).toContain('export const JOB_TYPES');
  });

  it('o aviso de desfecho vai no metadata do job e tem campo na tela', () => {
    // DT-12 (item 719): o trigger de job_queue le metadata.webhook_url. Sem
    // campo na tela, o aviso so existiria para quem enfileira por codigo.
    expect(hook).toContain('p_metadata');
    expect(hook).toContain('webhook_url');
    expect(page).toContain('Avisar quando terminar');
    expect(page).toContain('novoWebhook');
  });

  it('os tipos de job oferecidos sao os aceitos pelo CHECK da tabela', () => {
    const lista = hook.slice(hook.indexOf('export const JOB_TYPES'));
    const bloco = lista.slice(0, lista.indexOf('];'));
    expect(bloco).toContain("'message_fallback'");
    expect(bloco).not.toContain("'sync_bitrix24'");
    expect(bloco).not.toContain("'cleanup'");
    // Bitrix24 descomissionado: os tipos saíram do CHECK em 20261221150000.
    expect(bloco).not.toContain("'bitrix_activity'");
    expect(bloco).not.toContain("'bitrix_sync'");
  });

  it('permite agendar job para o futuro pela tela (DT-11 / item 718)', () => {
    expect(hook).toContain('p_run_at');
    expect(hook).toContain('runAt');
    expect(page).toContain('type="datetime-local"');
    expect(page).toContain('Agendado');
    expect(page).not.toContain('RUN_AT');
  });

  it('job esgotado entra na DLQ com motivo e aparece no filtro proprio da tela', () => {
    // Item 716: esgotar max_attempts marca dead_lettered_at/reason em FAILED,
    // a tela ganha filtro "Esgotados (DLQ)" e a limpeza guarda o job por 180 dias.
    // Caminho literal de proposito: security/detect-non-literal-fs-filename
    // reprova readFileSync que aponta para arquivo aberto em tempo de execucao.
    const migracao = readFileSync(
      resolve(
        __dirname,
        '../../supabase/migrations/20261220000000_job_queue_dead_letter.sql' // eslint-disable-line security/detect-non-literal-fs-filename
      ),
      'utf-8'
    );
    expect(migracao).toContain('dead_lettered_at=now()');
    expect(migracao).toContain('dead_letter_reason=p_error_message');
    expect(migracao).toContain('GREATEST(p_days_old, 180)');
    expect(page).toContain("setSelectedStatus('DLQ')");
    expect(page).toContain('Esgotados (DLQ)');
    expect(page).toContain('job.deadLetteredAt');
    expect(hook).toContain("status === 'DLQ'");
    expect(hook).toContain(".not('dead_lettered_at', 'is', null)");
    expect(hook).toContain('deadLetteredAt: job.dead_lettered_at');
  });

  it('todo motivo devolvido pela RPC tem mensagem propria, sem cair no generico', () => {
    // 20270105091000 devolve tipo_requer_admin para gerente nos tipos que
    // disparam envio externo (email/whatsapp/slack/webhook/notification).
    for (const motivo of ['sem_permissao', 'tipo_invalido', 'payload_invalido', 'tipo_requer_admin']) {
      expect(hook).toContain(`${motivo}:`);
    }
  });
});