import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

/**
 * `useUpdateDriver` existia sem chamador: nome, telefone, placa, tipo de veiculo
 * e `drivers.notes` nao tinham como ser corrigidos pela interface — as vias vivas
 * (aprovar, bloquear, whitelist, blacklist) so escrevem status e listas.
 */
const mutateMock = vi.fn();

vi.mock('@/hooks/useDrivers', () => ({
  useUpdateDriver: () => ({ mutate: mutateMock, isPending: false }),
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: vi.fn() } }));

import { DriverEditDialog } from '../DriverEditDialog';
import type { DriverWithIncidents } from '@/hooks/useDrivers';

const driver = {
  id: 'drv-1',
  name: 'Jose da Silva',
  phone: '11900000000',
  vehicleType: 'MOTORCYCLE',
  vehiclePlate: 'abc1d23',
  notes: null,
} as unknown as DriverWithIncidents;

describe('DriverEditDialog', () => {
  beforeEach(() => mutateMock.mockReset());

  it('abre com o cadastro atual e salva o que foi mudado', () => {
    render(<DriverEditDialog driver={driver} open onOpenChange={vi.fn()} />);

    const nome = screen.getByLabelText('Nome') as HTMLInputElement;
    expect(nome.value).toBe('Jose da Silva');

    fireEvent.change(nome, { target: { value: 'Jose da Silva Junior' } });
    fireEvent.change(screen.getByLabelText('Observações'), {
      target: { value: 'Prefere entregas na zona sul' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(mutateMock).toHaveBeenCalledTimes(1);
    expect(mutateMock.mock.calls[0][0]).toEqual({
      id: 'drv-1',
      data: {
        name: 'Jose da Silva Junior',
        phone: '11900000000',
        vehicle_type: 'MOTORCYCLE',
        // A placa volta em caixa alta mesmo vindo minuscula do banco.
        vehicle_plate: 'ABC1D23',
        notes: 'Prefere entregas na zona sul',
      },
    });
  });

  it('nome em branco bloqueia o salvar', () => {
    render(<DriverEditDialog driver={driver} open onOpenChange={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: '   ' } });

    expect(screen.getByText('O nome não pode ficar em branco.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Salvar' })).toHaveProperty('disabled', true);
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(mutateMock).not.toHaveBeenCalled();
  });

  // WCAG 3.3.1: o campo se declarava invalido sem dizer por que — o texto do erro
  // ja estava na tela, so nao estava ligado a ele.
  it('o erro do nome vazio e anunciado e fica ligado ao campo', () => {
    render(<DriverEditDialog driver={driver} open onOpenChange={vi.fn()} />);
    const campo = screen.getByLabelText('Nome');
    fireEvent.change(campo, { target: { value: '' } });

    const alerta = screen.getByRole('alert');
    expect(alerta.textContent).toMatch(/não pode ficar em branco/i);
    expect(campo.getAttribute('aria-invalid')).toBe('true');
    expect(campo.getAttribute('aria-describedby')).toBe(alerta.id);
  });

  it('com nome preenchido, nao sobra aria-describedby apontando para o nada', () => {
    render(<DriverEditDialog driver={driver} open onOpenChange={vi.fn()} />);
    const campo = screen.getByLabelText('Nome');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(campo.getAttribute('aria-describedby')).toBeNull();
  });
});
