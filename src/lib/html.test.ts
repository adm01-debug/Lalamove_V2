import { describe, it, expect, vi, afterEach } from 'vitest';
import { escapeHtml, openExternal } from './html';

describe('escape de HTML (etapa 183)', () => {
  it('neutraliza as 5 entidades que quebram a marcacao', () => {
    expect(escapeHtml('<img src=x onerror=alert(1)>')).toBe(
      '&lt;img src=x onerror=alert(1)&gt;',
    );
    expect(escapeHtml('a & b')).toBe('a &amp; b');
    expect(escapeHtml('"aspas"')).toBe('&quot;aspas&quot;');
    expect(escapeHtml("'simples'")).toBe('&#39;simples&#39;');
  });

  it('escapa o & antes dos demais, sem duplo escape', () => {
    // Se & fosse escapado por ultimo, o &amp; de &lt; viraria &amp;lt;.
    expect(escapeHtml('<')).toBe('&lt;');
    expect(escapeHtml('&lt;')).toBe('&amp;lt;');
  });
});

describe('openExternal (etapa 183)', () => {
  afterEach(() => vi.restoreAllMocks());

  it('abre em nova aba sem entregar window.opener ao site externo', () => {
    const spy = vi.spyOn(window, 'open').mockImplementation(() => null);
    openExternal('https://exemplo.com');
    expect(spy).toHaveBeenCalledWith('https://exemplo.com', '_blank', 'noopener,noreferrer');
  });
});
