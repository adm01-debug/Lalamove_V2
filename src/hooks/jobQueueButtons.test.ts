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

  it('a assinatura de processQueue nao promete contagem que nao mede', () => {
    expect(hook).not.toContain('return { processed: 0, errors: 0 };');
  });
});