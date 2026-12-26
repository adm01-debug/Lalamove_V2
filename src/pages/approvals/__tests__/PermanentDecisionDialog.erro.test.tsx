/**
 * WCAG 3.3.1: o campo se declarava invalido (`aria-invalid`) sem dizer por que.
 * O texto do erro ja estava na tela, so nao estava ligado ao campo — entao quem
 * usa leitor de tela ouvia "invalido" e nada mais, no formulario que manda um
 * motorista para a blacklist.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { PermanentDecisionDialog } from '../PermanentDecisionDialog';

function abrir() {
  return render(
    <PermanentDecisionDialog
      decision={{ kind: 'blacklist', driverName: 'Jose da Silva' }}
      isProcessing={false}
      onCancel={vi.fn()}
      onConfirm={vi.fn()}
    />,
  );
}

describe('PermanentDecisionDialog — erro ligado ao campo', () => {
  it('ao tocar e deixar vazio, o erro e anunciado e ligado ao campo', () => {
    abrir();
    const campo = screen.getByLabelText(/Motivo do bloqueio/i);
    // `touched` so vira true depois de digitar; voltar a vazio mantem o erro.
    fireEvent.change(campo, { target: { value: 'x' } });
    fireEvent.change(campo, { target: { value: '' } });

    const alerta = screen.getByRole('alert');
    expect(alerta.textContent).toMatch(/Informe o motivo/i);
    expect(campo.getAttribute('aria-invalid')).toBe('true');
    expect(campo.getAttribute('aria-describedby')).toBe(alerta.id);
  });

  it('com motivo preenchido, nao sobra aria-describedby apontando para o nada', () => {
    abrir();
    const campo = screen.getByLabelText(/Motivo do bloqueio/i);
    fireEvent.change(campo, { target: { value: 'documento falsificado' } });

    expect(screen.queryByRole('alert')).toBeNull();
    expect(campo.getAttribute('aria-describedby')).toBeNull();
  });
});
