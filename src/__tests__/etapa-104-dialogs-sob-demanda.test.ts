import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// Etapa 104: os dois dialogs grandes (OrderDetailModal ~1016 linhas e
// NewOrderDialog ~1171) sao `lazy()` E so montam na primeira abertura — antes
// eles baixavam o chunk no primeiro render da lista, mesmo para quem nunca
// abriu um pedido.
const pagina = () => readFileSync(path.join(process.cwd(), 'src/pages/OrdersPage.tsx'), 'utf8');

describe('OrdersPage — dialogs grandes sob demanda', () => {
  it('importa os dois dialogs com lazy()', () => {
    const fonte = pagina();
    expect(fonte).toContain("import('@/components/orders/OrderDetailModal')");
    expect(fonte).toContain("import('@/components/orders/NewOrderDialog')");
    expect(fonte).toMatch(/const OrderDetailModal = lazy\(/u);
    expect(fonte).toMatch(/const NewOrderDialog = lazy\(/u);
  });

  it('so monta cada dialog depois da primeira abertura', () => {
    const fonte = pagina();
    expect(fonte).toContain('{detailJaAberto && (');
    expect(fonte).toContain('{novoJaAberto && (');
    // a flag nasce falsa: nada de baixar chunk no primeiro paint
    expect(fonte).toMatch(/useState\(false\);[\s\S]{0,200}useState\(false\)/u);
  });

  it('Suspense mostra o skeleton do dialog em vez de tela vazia', () => {
    const fonte = pagina();
    const ocorrencias = fonte.match(/fallback=\{<DialogSkeleton/gu) ?? [];
    expect(ocorrencias.length).toBe(2);
    expect(fonte).not.toContain('fallback={null}');
  });
});
