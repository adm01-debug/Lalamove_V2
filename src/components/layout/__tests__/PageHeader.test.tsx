import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PageHeader } from '../PageHeader';

describe('PageHeader', () => {
  it('mostra um unico h1 com o titulo e a descricao', () => {
    render(<PageHeader titulo="Provedores de mapa" descricao="A troca vale imediatamente." />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Provedores de mapa');
    expect(screen.getByText('A troca vale imediatamente.')).toBeTruthy();
  });

  it('o botao de voltar chama quem decide a saida (guarda de dado nao salvo)', () => {
    const onVoltar = vi.fn();
    render(<PageHeader titulo="Provedores" voltarRotulo="Configuracoes" onVoltar={onVoltar} />);
    fireEvent.click(screen.getByRole('button', { name: /Configuracoes/ }));
    expect(onVoltar).toHaveBeenCalledTimes(1);
  });

  it('sem onVoltar nao inventa botao de voltar', () => {
    render(<PageHeader titulo="Provedores" voltarRotulo="Configuracoes" />);
    expect(screen.queryByRole('button', { name: /Configuracoes/ })).toBeNull();
  });

  it('renderiza aviso e acoes', () => {
    render(
      <PageHeader
        titulo="Provedores"
        aviso={<p>Modo leitura</p>}
        acoes={<button type="button">Salvar</button>}
      />,
    );
    expect(screen.getByText('Modo leitura')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeTruthy();
  });
});

describe('paginas internas usam o PageHeader (item 486)', () => {
  it('nenhuma pagina do layout tem h1 proprio', () => {
    // Paginas de auth ficam fora do AppLayout e precisam do proprio h1.
    const foraDoLayout = new Set([
      'AuthPage.tsx',
      'ForgotPasswordPage.tsx',
      'ResetPasswordPage.tsx',
      'MFAVerifyPage.tsx',
      'MFAEnrollPage.tsx',
      'UnauthorizedPage.tsx',
    ]);
    const dir = join(__dirname, '../../../pages');
    const comH1 = readdirSync(dir)
      .filter((nome) => nome.endsWith('.tsx') && !foraDoLayout.has(nome))
      .filter((nome) => /<h1[\s>]/.test(readFileSync(join(dir, nome), 'utf8')));
    expect(comH1).toEqual([]);
  });
});
