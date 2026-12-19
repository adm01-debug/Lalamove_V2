import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TruncateText } from '../truncate-text';

describe('TruncateText (FE-155)', () => {
  it('usa o proprio texto como title quando o texto e dinamico', () => {
    render(<TruncateText className="block">Endereco muito comprido do cliente</TruncateText>);
    const el = screen.getByText('Endereco muito comprido do cliente');
    expect(el.getAttribute('title')).toBe('Endereco muito comprido do cliente');
    expect(el.className).toContain('truncate');
    expect(el.className).toContain('block');
  });

  it('permite title explicito e elemento diferente de span', () => {
    render(
      <TruncateText as="p" title="Completo">
        Resumo
      </TruncateText>,
    );
    const el = screen.getByText('Resumo');
    expect(el.tagName).toBe('P');
    expect(el.getAttribute('title')).toBe('Completo');
  });

  it('nao inventa title quando o conteudo e um elemento', () => {
    render(
      <TruncateText>
        <strong>Negrito</strong>
      </TruncateText>,
    );
    expect(screen.getByText('Negrito').parentElement?.getAttribute('title')).toBeNull();
  });
});
