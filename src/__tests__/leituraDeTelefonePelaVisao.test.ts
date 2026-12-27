import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

/**
 * `lalamove_orders` e `drivers` nao entregam telefone a quem esta logado: pedir a
 * coluna, ou `*`, devolve 42501 e a tela inteira fica vazia. Telefone se le por
 * `orders_operator_view` e `drivers_safe_view`.
 */
const SRC = resolve(__dirname, '..');
const TABELAS = ['lalamove_orders', 'drivers'];
/** Alvos de embed que chegam nessas tabelas (pelo nome ou pela coluna do vinculo). */
const EMBEDS = [...TABELAS, 'driver_id', 'order_id'];

function arquivos(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const caminho = join(dir, e.name);
    if (e.isDirectory()) return /__tests__|integrations|test/.test(e.name) ? [] : arquivos(caminho);
    return /\.tsx?$/.test(e.name) && !/\.(test|spec)\./.test(e.name) ? [caminho] : [];
  });
}

/** Texto do argumento de `.select(...)`: literal ou constante declarada no arquivo. */
function colunasDoSelect(fonte: string, arg: string): string {
  const literal = /^\s*(['"`])([\s\S]*?)\1/.exec(arg);
  if (literal) return literal[2];
  const nome = /^\s*([A-Za-z_]\w*)/.exec(arg)?.[1];
  const declaracao = nome && new RegExp(`const ${nome}\\b[^=]*=([\\s\\S]*?);\\n`).exec(fonte);
  return declaracao ? declaracao[1] : '';
}

function problemas(fonte: string): string[] {
  const achados: string[] = [];
  const direto = new RegExp(`\\.from\\(\\s*['"](${TABELAS.join('|')})['"]\\s*\\)\\s*\\.select\\(`, 'g');
  for (const m of fonte.matchAll(direto)) {
    // Tira os vinculos entre parenteses: eles sao conferidos na regra de baixo.
    const colunas = colunasDoSelect(fonte, fonte.slice(m.index + m[0].length)).replace(/\([^()]*\)/g, '');
    if (/\*|phone/.test(colunas)) achados.push(`${m[1]}: ${colunas.trim().slice(0, 60)}`);
  }
  const embed = new RegExp(`(?<![\\w.])(${EMBEDS.join('|')})(?:![a-z_]+)?\\s*\\(([^()]*)\\)`, 'g');
  for (const m of fonte.matchAll(embed)) {
    if (/\*|\bphone\b|_phone\b/.test(m[2])) achados.push(`${m[1]}(${m[2].trim().slice(0, 60)})`);
  }
  return achados;
}

describe('telefone so se le pelas visoes', () => {
  it('reconhece os formatos que quebram', () => {
    expect(problemas(".from('drivers').select('id, phone')")).toHaveLength(1);
    expect(problemas(".from('lalamove_orders')\n .select('*', { head: true })")).toHaveLength(1);
    expect(problemas('const C = `*, drivers:driver_id (name, phone)`;\n x.from("lalamove_orders").select(C)')).toHaveLength(2);
    expect(problemas(".from('lalamove_orders').select('id, drivers:drivers_safe_view (name, phone)')")).toEqual([]);
  });

  it('nenhuma tela ou servico pede telefone as tabelas', () => {
    const achados = arquivos(SRC).flatMap((a) => problemas(readFileSync(a, 'utf8')).map((p) => `${relative(SRC, a)} -> ${p}`));
    expect(achados).toEqual([]);
  });
});
