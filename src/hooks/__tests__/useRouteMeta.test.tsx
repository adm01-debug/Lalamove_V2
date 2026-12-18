import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import { rotaMetaDePath, trilhaDoPath, useRouteMeta } from '../useRouteMeta';

function wrapperEm(path: string) {
  return ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>
  );
}

describe('useRouteMeta (item 462)', () => {
  it('resolve titulo e secao pelo route-config, nao pelo pedaco da URL', () => {
    const meta = rotaMetaDePath('/settings/uapi');
    expect(meta.label).not.toBe('uapi');
    expect(meta.label).toBe('UAPI Settings');
    expect(meta.section).toBeTruthy();
    expect(meta.segmento).toBe('uapi');
  });

  it('canoniza alias /dashboard para a rota inicial', () => {
    const meta = rotaMetaDePath('/dashboard');
    expect(meta.path).toBe('/');
    expect(meta.label).toBe('Dashboard');
    expect(trilhaDoPath('/dashboard').map((r) => r.path)).toEqual(['/']);
  });

  it('cai no segmento da URL quando a rota nao esta na config', () => {
    const meta = rotaMetaDePath('/tela-inexistente');
    expect(meta.rota).toBeUndefined();
    expect(meta.label).toBe('tela-inexistente');
    expect(meta.description).toBe('');
  });

  it('o hook acompanha a rota atual no Router', () => {
    const { result } = renderHook(() => useRouteMeta(), {
      wrapper: wrapperEm('/cache-status'),
    });
    expect(result.current.path).toBe('/cache-status');
    expect(result.current.rota?.parent).toBe('/settings');
    expect(trilhaDoPath('/cache-status').map((r) => r.path)).toEqual(['/settings', '/cache-status']);
  });
});