import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { FIELD_OPTIONS } from '../RiskRulesPage.dialogs';

/**
 * A-040: a tela oferecia campos que o avaliador nao conhecia. A regra era salva
 * como Ativa, aparecia na lista e nunca disparava (o `switch` caia no
 * `default: return false`). Este teste impede que as duas listas divirjam de novo.
 */
describe('campos de regra de risco x avaliador', () => {
  const fonte = readFileSync(
    resolve(__dirname, '../../../supabase/functions/evaluate-driver/index.ts'),
    'utf-8',
  );
  const inicio = fonte.indexOf('function evaluateCondition');
  const corpo = fonte.slice(inicio, fonte.indexOf('switch (operator)', inicio));

  const camposNoAvaliador = new Set(
    [...corpo.matchAll(/case '([a-z_]+)':/g)].map((m) => m[1]),
  );

  it('todo campo oferecido na tela tem case no avaliador', () => {
    const semCase = FIELD_OPTIONS.map((o) => o.value).filter((v) => !camposNoAvaliador.has(v));
    expect(semCase).toEqual([]);
  });

  it('os campos que quebravam a regra (seed da migration) estao atendidos', () => {
    // 20251224181603 semeia regras ativas com estes dois campos.
    expect(camposNoAvaliador.has('days_since_registration')).toBe(true);
    expect(camposNoAvaliador.has('completion_rate')).toBe(true);
    expect(camposNoAvaliador.has('external_rating')).toBe(true);
    expect(camposNoAvaliador.has('external_total_deliveries')).toBe(true);
    expect(camposNoAvaliador.has('external_success_rate')).toBe(true);
  });
});
