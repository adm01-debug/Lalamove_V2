import { describe, expect, it } from 'vitest';
import { act, renderHook, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAlertsUrlState } from '@/hooks/useAlertsUrlState';

function SondaLocalizacao() {
  return <span data-testid="busca">{useLocation().search}</span>;
}

function buscarNaTela(): string {
  return screen.getByTestId('busca').textContent ?? '';
}

function wrapperPara(rota: string) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <MemoryRouter initialEntries={[rota]}>
        {children}
        <SondaLocalizacao />
      </MemoryRouter>
    );
  };
}

describe('useAlertsUrlState (UX-145)', () => {
  it('sem parametros devolve os padroes', () => {
    const { result } = renderHook(() => useAlertsUrlState(), { wrapper: wrapperPara('/alerts') });
    expect(result.current.severityFilter).toBe('ALL');
    expect(result.current.groupBy).toBe('severity');
    expect(result.current.sortBy).toBe('newest');
    expect(result.current.viewMode).toBe('list');
  });

  it('le valores validos da URL', () => {
    const { result } = renderHook(() => useAlertsUrlState(), {
      wrapper: wrapperPara('/alerts?severity=CRITICAL&groupBy=type&sortBy=oldest&viewMode=compact'),
    });
    expect(result.current.severityFilter).toBe('CRITICAL');
    expect(result.current.groupBy).toBe('type');
    expect(result.current.sortBy).toBe('oldest');
    expect(result.current.viewMode).toBe('compact');
  });

  it('ignora valores invalidos e cai no padrao', () => {
    const { result } = renderHook(() => useAlertsUrlState(), {
      wrapper: wrapperPara('/alerts?severity=BANANA&groupBy=xx&sortBy=yy&viewMode=zz'),
    });
    expect(result.current.severityFilter).toBe('ALL');
    expect(result.current.groupBy).toBe('severity');
    expect(result.current.sortBy).toBe('newest');
    expect(result.current.viewMode).toBe('list');
  });

  it('setter grava na URL e omite o valor padrao', () => {
    const { result } = renderHook(() => useAlertsUrlState(), { wrapper: wrapperPara('/alerts') });
    act(() => result.current.setSeverityFilter('CRITICAL'));
    expect(buscarNaTela()).toContain('severity=CRITICAL');
    act(() => result.current.setGroupBy('time'));
    expect(buscarNaTela()).toContain('groupBy=time');
    act(() => result.current.setSeverityFilter('ALL'));
    expect(buscarNaTela()).not.toContain('severity=');
  });
});
