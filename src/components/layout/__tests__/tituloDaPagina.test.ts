// UX-003: o cabecalho caia no literal 'Dashboard' em qualquer rota sem linha na
// tabela manual ou no menu lateral. Este teste percorre as rotas reais de
// `App.tsx` (tabela ROTAS_INTERNAS) e falha quando uma pagina perde o titulo.
import { describe, it, expect } from 'vitest';
<<<<<<< HEAD
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { tituloDaPagina } from '@/routes/route-config';
=======
import { tituloDaPagina } from '../AppLayout';
import { ROTAS_INTERNAS } from '@/routes/route-config';
>>>>>>> b48fbe82 (feat(rotas): App.tsx passa a derivar as rotas do route-config (item 458))

/**
 * Rotas de pagina: as internas que o `App.tsx` monta a partir de
 * `ROTAS_INTERNAS` (item 458/UX-002). Ignora `path="*"` e os redirecionamentos.
 */
function rotasDePagina(): string[] {
  return ROTAS_INTERNAS.map((rota) => rota.path);
}

describe('ux-003 — titulo do cabecalho por rota', () => {
  const rotas = rotasDePagina();

  it('encontra as rotas do App (o parser nao pode passar em vazio)', () => {
    expect(rotas.length).toBeGreaterThan(40);
  });

  it('nenhuma rota cai no titulo padrao', () => {
    const semTitulo = rotas.filter((r) => tituloDaPagina(r).title === 'Dashboard');
    // '/' e o dashboard de verdade, entao 'Dashboard' e o titulo correto — nao e
    // rota esquecida na tabela. '/dashboard' e alias com <Navigate replace>
    // (UX-019, ALIASES_DE_ROTA), por isso sai da varredura acima e cai em '/'.
    expect(semTitulo).toEqual(['/']);
  });

  it('os titulos sao especificos, nao repetidos entre paginas diferentes', () => {
    const titulos = new Set(rotas.map((r) => tituloDaPagina(r).title));
    expect(titulos.size).toBeGreaterThan(30);
  });
});