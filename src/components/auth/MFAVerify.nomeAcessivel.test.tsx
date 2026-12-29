/**
 * WCAG 4.1.2 / 3.3.2 — o campo do codigo MFA so tinha `placeholder="000000"`.
 * Placeholder nao e nome acessivel: some ao digitar e varios leitores de tela
 * anunciam so "edicao, em branco". Com MFA obrigatorio em rota protegida
 * (`ProtectedRoute requireMFA`), isso trancava o login de quem usa leitor de
 * tela — nao e incomodo de navegacao, e porta fechada.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

// O campo so aparece depois do challenge (MFAVerify.tsx:54), entao o mock
// precisa chamar o onSuccess que o componente passa.
vi.mock('@/hooks/useMFA', () => ({
  useMFA: () => ({
    createChallenge: (_: unknown, opts?: { onSuccess?: () => void }) => opts?.onSuccess?.(),
    isCreatingChallenge: false,
    verifyChallenge: vi.fn(),
    isVerifyingChallenge: false,
  }),
}));

import { MFAVerify } from './MFAVerify';

describe('MFAVerify — nome acessivel do campo de codigo', () => {
  it('o campo e alcancavel pelo nome, nao pelo placeholder', () => {
    render(<MFAVerify />);
    // getByLabelText falha se o unico "nome" for o placeholder.
    expect(screen.getByLabelText(/código de verificação de 6 dígitos/i)).toBeTruthy();
  });

  it('a instrucao do cartao e anunciada junto com o campo', () => {
    render(<MFAVerify />);
    const campo = screen.getByLabelText(/código de verificação de 6 dígitos/i);
    const descrito = campo.getAttribute('aria-describedby');
    expect(descrito).toBeTruthy();
    const instrucao = document.getElementById(descrito as string);
    expect(instrucao?.textContent).toMatch(/6 dígitos do seu aplicativo autenticador/i);
  });

  it('aceita preenchimento automatico de codigo de uso unico', () => {
    render(<MFAVerify />);
    const campo = screen.getByLabelText(/código de verificação de 6 dígitos/i);
    expect(campo.getAttribute('autocomplete')).toBe('one-time-code');
  });
});
