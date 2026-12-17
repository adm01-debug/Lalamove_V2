import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { RISK_RULE_FIELDS, FIELD_OPTIONS } from '@/pages/RiskRulesPage.dialogs';

/**
 * A-040: a lista de campos da tela e o `switch` do avaliador foram escritos em
 * lugares diferentes e divergiram — 5 campos viravam regra "Ativa" que nunca
 * disparava (caíam no `default: return false`). Este teste trava a divergência.
 */
describe('campos de regra de risco x avaliador da edge', () => {
  // Item 888: o avaliador saiu de `index.ts` para `condicao.ts` (modulo puro,
  // testavel sem subir o servidor). O teste segue o codigo real.
  const fonte = readFileSync(
    resolve(__dirname, '../../../supabase/functions/evaluate-driver/condicao.ts'),
    'utf8',
  );
  const avaliador = fonte;
  const operadores = [
    'less_than', 'less_than_or_equal', 'greater_than', 'greater_than_or_equal', 'equals', 'not_equals',
  ];
  const cases = new Set(
    [...avaliador.matchAll(/case '([a-z_]+)':/g)]
      .map((m) => m[1])
      .filter((c) => !operadores.includes(c)),
  );

  it('encontrou o avaliador e os cases', () => {
    expect(fonte).toContain('export function evaluateCondition(');
    expect(cases.size).toBeGreaterThanOrEqual(10);
  });

  it.each(RISK_RULE_FIELDS)('"%s" oferecido na tela tem case no avaliador', (campo) => {
    expect(cases.has(campo)).toBe(true);
  });

  // Item 848: campo que existe em `drivers` mas nao tem produtor continua
  // oferecido (o dado pode passar a ser gravado), porem precisa estar marcado -
  // senao a tela vende regra que nunca dispara.
  it('campos sem produtor estao marcados como sem dado', () => {
    const marcados = FIELD_OPTIONS.filter((o) => 'semDado' in o).map((o) => o.value);
    for (const campo of ['failed_deliveries', 'cancelled_deliveries', 'external_rating', 'external_total_deliveries', 'external_success_rate']) {
      expect(marcados).toContain(campo);
    }
  });

  it('campo marcado continua tendo case no avaliador', () => {
    const marcados = FIELD_OPTIONS.filter((o) => 'semDado' in o).map((o) => o.value);
    expect(marcados.length).toBe(5);
    for (const campo of marcados) expect(cases.has(campo)).toBe(true);
  });
});
