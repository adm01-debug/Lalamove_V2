import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Plus } from 'lucide-react';
import { ExtendedFAB, MiniFAB, SpeedDialFAB } from '../fab-variants';

// Resgate da branch arquivo-261218/chore-resgata-1013: as tres variantes de FAB
// existiam so la. O teste garante que o re-export de floating-action-button
// continua entregando componente funcional.
describe('fab-variants', () => {
  it('ExtendedFAB mostra o rotulo e chama onClick', async () => {
    const onClick = vi.fn();
    render(<ExtendedFAB icon={Plus} label="Novo pedido" onClick={onClick} />);
    const botao = screen.getByRole('button', { name: /novo pedido/i });
    await userEvent.click(botao);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('MiniFAB usa o tooltip como nome acessivel', () => {
    render(<MiniFAB icon={Plus} onClick={() => {}} tooltip="Adicionar" />);
    expect(screen.getByRole('button', { name: /adicionar/i })).toBeInTheDocument();
  });

  it('SpeedDialFAB abre as acoes ao clicar', async () => {
    const criar = vi.fn();
    render(<SpeedDialFAB actions={[{ icon: Plus, label: 'Criar', onClick: criar }]} />);
    await userEvent.click(screen.getByRole('button'));
    await userEvent.click(screen.getByRole('button', { name: /criar/i }));
    expect(criar).toHaveBeenCalledTimes(1);
  });
});
