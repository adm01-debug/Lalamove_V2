import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SkipLink } from '../useAccessibility';

function mockMovimento(reduzido: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: vi.fn().mockImplementation((consulta: string) => ({
      matches: reduzido && consulta.includes('prefers-reduced-motion: reduce'),
      media: consulta,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
}

describe('SkipLink respeita menos movimento (item 642)', () => {
  let scrollIntoView: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView as unknown as typeof Element.prototype.scrollIntoView;
    document.body.innerHTML = '<main id="main-content" tabindex="-1"><button>Alvo</button></main>';
    delete document.documentElement.dataset.reducedMotion;
    mockMovimento(false);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete document.documentElement.dataset.reducedMotion;
  });

  it('rola suave quando o sistema nao pediu menos movimento', () => {
    render(<SkipLink />);
    fireEvent.click(screen.getByText('Pular para o conteúdo principal'));
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth' });
  });

  it('rola sem animacao quando o sistema pede menos movimento', () => {
    mockMovimento(true);
    render(<SkipLink />);
    fireEvent.click(screen.getByText('Pular para o conteúdo principal'));
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto' });
  });

  it('rola sem animacao quando o usuario forca movimento reduzido na preferencia', () => {
    document.documentElement.dataset.reducedMotion = 'on';
    render(<SkipLink />);
    fireEvent.click(screen.getByText('Pular para o conteúdo principal'));
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto' });
  });
});
