/**
 * Etapa 187 — contract test consumer-driven entre o front e as Edge Functions.
 *
 * `fixtures/contratos.json` tem, para cada contrato do registro, um payload
 * valido e um invalido (tipo errado / valor vazio) no formato que a Edge
 * Function recebe. Os testes Deno (`supabase/functions/_shared/contract.test.ts`)
 * validam os mesmos casos; aqui eles passam pelo registro gerado para o front.
 *
 * Se um contrato mudar so num lado, um dos dois testes fica vermelho — que e o
 * ponto: a mesma fixture invalida tem de falhar nas duas pontas.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CONTRACT_REGISTRY, getSchema } from './schemas.generated';

interface CasoFixture {
  contrato: keyof typeof CONTRACT_REGISTRY;
  versao: 'v1';
  tipo: 'valido' | 'tipo-errado' | 'valor-vazio';
  campo?: string;
  payload: unknown;
}

const ler = (caminho: string) => readFileSync(resolve(process.cwd(), caminho), 'utf8');

const casos = (JSON.parse(ler('src/contracts/fixtures/contratos.json')) as { casos: CasoFixture[] })
  .casos;

describe('contratos front ↔ edge (etapa 187)', () => {
  it('o registro do front nao ficou para tras do Deno', () => {
    const fonte = ler('supabase/functions/_shared/schemas.ts');
    const sha = createHash('sha256').update(fonte).digest('hex');
    const gerado = ler('src/contracts/schemas.generated.ts');
    expect(gerado.split('\n')[1]).toContain(sha);
  });

  it('todo contrato do registro tem fixture', () => {
    const cobertos = new Set(casos.map((caso) => caso.contrato));
    expect([...Object.keys(CONTRACT_REGISTRY)].filter((nome) => !cobertos.has(nome as never))).toEqual(
      [],
    );
  });

  it.each(casos.filter((caso) => caso.tipo === 'valido'))(
    '$contrato aceita o payload valido',
    (caso) => {
      expect(getSchema(caso.contrato, caso.versao).safeParse(caso.payload).success).toBe(true);
    },
  );

  it.each(casos.filter((caso) => caso.tipo !== 'valido'))(
    '$contrato rejeita payload $tipo',
    (caso) => {
      const resultado = getSchema(caso.contrato, caso.versao).safeParse(caso.payload);
      expect(resultado.success).toBe(false);
      if (!resultado.success && caso.campo) {
        const campos = resultado.error.issues.map((issue) => issue.path.join('.'));
        expect(campos).toContain(caso.campo);
      }
    },
  );
});
