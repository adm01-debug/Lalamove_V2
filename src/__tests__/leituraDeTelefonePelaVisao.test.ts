import { describe, it, expect } from 'vitest';

/**
 * Estas tabelas nao entregam telefone a quem esta logado: pedir a coluna, ou `*`,
 * devolve 42501 e a tela inteira fica vazia. Quem precisa le pela visao da tabela
 * (`drivers_safe_view`, `*_operator_view`).
 */
const FONTES = import.meta.glob<string>(
  ['../**/*.{ts,tsx}', '!../**/__tests__/**', '!../**/*.{test,spec}.{ts,tsx}', '!../integrations/**', '!../test/**'],
  { query: '?raw', import: 'default', eager: true },
);

const LEITURA_DIRETA = /\.from\(\s*['"](lalamove_orders|drivers|lalamove_stops|notification_messages)['"]\s*\)\s*\.select\(/g;
/** O que a tabela nao entrega: telefone, e texto livre onde alguem pode ter digitado um. */
const SO_PELA_VISAO: Record<string, RegExp> = {
  lalamove_orders: /\*|phone|internal_notes|cancellation_notes|\bmetadata\b/,
  drivers: /\*|\bphone\b|\bnotes\b|blacklist_reason/,
  lalamove_stops: /\*|phone|remarks/,
  notification_messages: /\*|phone|body_preview|metadata|error_code|_message_id/,
};
/** Vinculos que chegam nessas tabelas, pelo nome ou pela coluna, sem e com `!dica`. */
const VINCULOS = [
  /(?<![\w.])(lalamove_orders|drivers|lalamove_stops|notification_messages|driver_id|order_id|stop_id)\s*\(([^()]*)\)/g,
  /(?<![\w.])(lalamove_orders|drivers|lalamove_stops|notification_messages|driver_id|order_id|stop_id)![a-z_]+\s*\(([^()]*)\)/g,
];

/** Texto do argumento de `.select(...)`: literal ou constante declarada no arquivo. */
function colunasDoSelect(fonte: string, arg: string): string {
  const literal = /^\s*(['"`])([\s\S]*?)\1/.exec(arg);
  if (literal) return literal[2];
  const nome = /^\s*([A-Za-z_]\w*)/.exec(arg)?.[1];
  const inicio = nome ? fonte.indexOf(`const ${nome} =`) : -1;
  return inicio < 0 ? '' : fonte.slice(inicio, fonte.indexOf(';\n', inicio));
}

function problemas(fonte: string): string[] {
  const achados: string[] = [];
  for (const m of fonte.matchAll(LEITURA_DIRETA)) {
    // Tira os vinculos entre parenteses: eles sao conferidos na regra de baixo.
    const colunas = colunasDoSelect(fonte, fonte.slice(m.index + m[0].length)).replace(/\([^()]*\)/g, '');
    if (SO_PELA_VISAO[m[1]].test(colunas)) achados.push(`${m[1]}: ${colunas.trim().slice(0, 60)}`);
  }
  for (const m of VINCULOS.flatMap((v) => [...fonte.matchAll(v)])) {
    if (/\*|\bphone\b|_phone\b|\b(internal_|cancellation_)?notes\b|\bremarks\b|\bblacklist_reason\b/.test(m[2])) achados.push(`${m[1]}(${m[2].trim().slice(0, 60)})`);
  }
  return achados;
}

describe('telefone so se le pelas visoes', () => {
  it('reconhece os formatos que quebram', () => {
    expect(problemas(".from('drivers').select('id, phone')")).toHaveLength(1);
    expect(problemas(".from('lalamove_orders')\n .select('*', { head: true })")).toHaveLength(1);
    expect(problemas('const C = `*, drivers:driver_id (name, phone)`;\n x.from("lalamove_orders").select(C)')).toHaveLength(2);
    expect(problemas("select('id, driver:drivers!fk_do_motorista (name, phone)')")).toHaveLength(1);
    expect(problemas(".from('lalamove_stops')\n .select('address, contact_phone')")).toHaveLength(1);
    expect(problemas(".from('notification_messages').select('status, body_preview')")).toHaveLength(1);
    expect(problemas(".from('notification_messages').select('status, created_at')")).toEqual([]);
    expect(problemas(".from('lalamove_stops').select('address, remarks')")).toHaveLength(1);
    expect(problemas(".from('drivers').select('id, notes')")).toHaveLength(1);
    expect(problemas(".from('lalamove_orders').select('id, drivers:drivers_safe_view (name, phone)')")).toEqual([]);
  });

  it('nenhuma tela ou servico pede telefone as tabelas', () => {
    expect(Object.keys(FONTES).length).toBeGreaterThan(500);
    const achados = Object.entries(FONTES).flatMap(([arquivo, fonte]) => problemas(fonte).map((p) => `${arquivo} -> ${p}`));
    expect(achados).toEqual([]);
  });
});
