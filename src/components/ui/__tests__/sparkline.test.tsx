import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Sparkline, TrendIndicator, MiniSparkline, Comparison } from '../sparkline';

describe('Sparkline', () => {
  it('nao renderiza com menos de 2 pontos', () => {
    const { container: vazio } = render(<Sparkline data={[]} />);
    expect(vazio.innerHTML).toBe('');
    const { container: um } = render(<Sparkline data={[5]} />);
    expect(um.innerHTML).toBe('');
  });

  it('renderiza svg com aria-label de tendencia de queda', () => {
    const { container } = render(<Sparkline data={[10, 5, 1]} />);
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute('aria-label')).toContain('Tendência: queda');
  });

  it('renderiza aria-label de tendencia de alta', () => {
    const { container } = render(<Sparkline data={[1, 5, 10]} />);
    expect(container.querySelector('svg')?.getAttribute('aria-label')).toContain('Tendência: alta');
  });

  it('nao renderiza area quando showArea=false', () => {
    const { container } = render(<Sparkline data={[1, 2, 3]} showArea={false} />);
    expect(container.querySelectorAll('path[fill^="url("]').length).toBe(0);
  });

  it('renderiza um circulo por ponto quando showDots=true', () => {
    const { container } = render(<Sparkline data={[1, 2, 3, 4]} showDots />);
    // 4 dots + 1 ponto final
    expect(container.querySelectorAll('circle').length).toBe(5);
  });

  it('destaca maximo e minimo', () => {
    const { container } = render(<Sparkline data={[1, 9, 4]} highlightMax highlightMin />);
    const fills = Array.from(container.querySelectorAll('circle')).map((c) => c.getAttribute('fill'));
    expect(fills).toContain('hsl(var(--success))');
    expect(fills).toContain('hsl(var(--destructive))');
  });

  it('renderiza anotacoes validas e ignora indices invalidos', () => {
    const { container } = render(
      <Sparkline
        data={[1, 2, 3]}
        annotations={[
          { index: 1, label: 'pico' },
          { index: 99, label: 'fora' },
          { index: -1, label: 'negativo' },
        ]}
      />
    );
    const textos = Array.from(container.querySelectorAll('text')).map((t) => t.textContent);
    expect(textos).toEqual(['pico']);
  });

  it('aplica altura customizada', () => {
    const { container } = render(<Sparkline data={[1, 2]} height={64} />);
    expect(container.querySelector('svg')?.getAttribute('style')).toContain('height: 64px');
  });

  it('lida com serie constante sem NaN', () => {
    const { container } = render(<Sparkline data={[7, 7, 7]} />);
    const d = container.querySelector('path')?.getAttribute('d') ?? '';
    expect(d).not.toContain('NaN');
  });
});

describe('TrendIndicator', () => {
  it('mostra aumento com sinal positivo', () => {
    const { container } = render(<TrendIndicator value={10} previousValue={5} />);
    expect(container.textContent).toContain('+100.0%');
    expect(container.querySelector('[role="status"]')?.getAttribute('aria-label')).toContain('Aumento');
  });

  it('mostra queda', () => {
    const { container } = render(<TrendIndicator value={5} previousValue={10} />);
    expect(container.textContent).toContain('50.0%');
    expect(container.querySelector('[role="status"]')?.getAttribute('aria-label')).toContain('Queda');
  });

  it('mostra estado estavel quando nao ha variacao', () => {
    const { container } = render(<TrendIndicator value={0} />);
    expect(container.querySelector('[role="status"]')?.getAttribute('aria-label')).toContain('Estável');
  });

  it('usa value direto quando previousValue e zero', () => {
    const { container } = render(<TrendIndicator value={7} previousValue={0} />);
    expect(container.textContent).toContain('7.0%');
  });

  it('formata como numero e moeda', () => {
    const { container: numero } = render(<TrendIndicator value={12.34} format="number" />);
    expect(numero.textContent).toContain('12.3');
    const { container: moeda } = render(<TrendIndicator value={9} format="currency" />);
    expect(moeda.textContent).toContain('$9.00');
  });

  it('inverte as cores quando invertColors=true', () => {
    const { container } = render(<TrendIndicator value={10} previousValue={5} invertColors />);
    expect(container.querySelector('[role="status"]')?.className).toContain('text-destructive');
  });

  it('omite valor e icone quando desligados', () => {
    const { container } = render(<TrendIndicator value={10} showValue={false} showIcon={false} />);
    expect(container.querySelector('svg')).toBeNull();
    expect(container.textContent).toBe('');
  });

  it('renderiza label e aceita className', () => {
    const { container } = render(<TrendIndicator value={3} label="pedidos" className="extra" />);
    expect(container.textContent).toContain('pedidos');
    expect(container.querySelector('[role="status"]')?.className).toContain('extra');
  });
});

describe('MiniSparkline', () => {
  it('nao renderiza com menos de 2 pontos', () => {
    const { container } = render(<MiniSparkline data={[1]} />);
    expect(container.innerHTML).toBe('');
  });

  it('renderiza caminho com dimensoes informadas', () => {
    const { container } = render(<MiniSparkline data={[1, 4, 2]} width={80} height={24} />);
    const svg = container.querySelector('svg');
    expect(svg?.getAttribute('width')).toBe('80');
    expect(svg?.getAttribute('height')).toBe('24');
    expect(svg?.querySelector('path')?.getAttribute('d')).toContain('M ');
  });

  it('usa cor de queda quando a serie cai', () => {
    const { container } = render(<MiniSparkline data={[9, 3]} />);
    expect(container.querySelector('path')?.getAttribute('stroke')).toBe('hsl(var(--destructive))');
  });
});

describe('Comparison', () => {
  it('mostra diferenca absoluta quando pedido', () => {
    const { container } = render(<Comparison current={15} previous={10} showAbsolute />);
    expect(container.textContent).toContain('(+5)');
  });

  it('omite diferenca absoluta por padrao', () => {
    const { container } = render(<Comparison current={15} previous={10} />);
    expect(container.textContent).not.toContain('(+5)');
  });

  it('trata previous zero sem divisao invalida', () => {
    const { container } = render(<Comparison current={8} previous={0} />);
    expect(container.textContent).not.toContain('NaN');
    expect(container.textContent).not.toContain('Infinity');
  });

  it('renderiza label', () => {
    const { container } = render(<Comparison current={2} previous={1} label="vs ontem" />);
    expect(container.textContent).toContain('vs ontem');
  });
});
