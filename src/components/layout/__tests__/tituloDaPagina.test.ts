// UX-003: o cabecalho caia no literal 'Dashboard' em qualquer rota sem linha na
// tabela manual ou no menu lateral. Este teste percorre as rotas reais de
// `App.tsx` e falha quando uma pagina perde o titulo.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { tituloDaPagina } from '@/routes/route-config';

const appSrc = readFileSync(resolve(__dirname, '../../../App.tsx'), 'utf8');

/** Rotas de pagina: ignora `path="*"` e as que so redirecionam (`<Navigate>`). */
function rotasDePagina(fonte: string): string[] {
  const rotas: string[] = [];
  for (const linha of fonte.split('\n')) {
    const m = linha.match(/<Route\s+path="([^"]+)"/);
    if (!m) continue;
    const path = m[1];
    if (path === '*') continue;
    // UX-019: a rota so redireciona quando o elemento e exatamente um <Navigate>.
    if (/<Navigate\b/.test(linha)) continue;
    // So as rotas internas passam pelo AppLayout — /auth, /reset-password e
    // companhia ficam fora dele e nao tem cabecalho com titulo.
    if (!linha.includes('<ProtectedRoute')) continue;
    rotas.push(path);
  }
  return rotas;
}

describe('ux-003 — titulo do cabecalho por rota', () => {
  const rotas = rotasDePagina(appSrc);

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