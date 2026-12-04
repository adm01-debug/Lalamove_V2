// Guarda da etapa 260: colunas de autoria que apontam para auth.users nao podem
// voltar a NO ACTION. Sem ON DELETE, a conta de quem saiu da empresa fica
// indeletavel (erro 23503) e a trilha de auditoria impede a exclusao.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const MIG = join(REPO, 'supabase', 'migrations');
const CORRECAO = '20261204210000_fk_autoria_on_delete_set_null.sql';

// (tabela, coluna) cobertas pela migration da etapa 260.
const AUTORIA = [
  ['geo_budget', 'updated_by'],
  ['geo_defaults', 'updated_by'],
  ['geo_settings', 'updated_by'],
  ['job_queue', 'created_by'],
  ['lalamove_webhook_config', 'registered_by'],
];

test('etapa 260: a migration coloca ON DELETE SET NULL nas 5 colunas de autoria', () => {
  const t = readFileSync(join(MIG, CORRECAO), 'utf8');
  for (const [tabela, coluna] of AUTORIA) {
    assert.ok(
      new RegExp(`ALTER TABLE public\\.${tabela}[\\s\\S]{0,200}?REFERENCES auth\\.users\\(id\\) ON DELETE SET NULL`).test(t),
      `falta SET NULL em ${tabela}.${coluna}`,
    );
  }
  assert.ok(!/ON DELETE CASCADE/i.test(t), 'CASCADE apagaria a trilha de auditoria');
});

test('etapa 260: nenhuma migration posterior recria essas FKs sem ON DELETE', () => {
  const ofensores = [];
  for (const f of readdirSync(MIG).filter((n) => n.endsWith('.sql') && n > CORRECAO).sort()) {
    const t = readFileSync(join(MIG, f), 'utf8');
    for (const [tabela, coluna] of AUTORIA) {
      const recria = new RegExp(
        `(?:CREATE TABLE[^;]*?public\\.${tabela}|ALTER TABLE public\\.${tabela})[\\s\\S]{0,400}?\\b${coluna}\\b[^;]{0,80}REFERENCES auth\\.users\\(id\\)(?!\\s+ON DELETE SET NULL)`,
        'i',
      );
      if (recria.test(t)) ofensores.push(`${f} -> ${tabela}.${coluna}`);
    }
  }
  assert.deepEqual(ofensores, [], `FKs de autoria recriadas sem SET NULL:\n${ofensores.join('\n')}`);
});