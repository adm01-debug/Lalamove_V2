import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { Incident } from '@/hooks/useIncidents';
import { EditIncidentDialog } from '../IncidentDialogs';
import { IncidentDesktopTable } from '../IncidentDesktopTable';

const incident = {
  id: 'i1',
  driverId: 'd1',
  driverName: 'João',
  type: 'LATE_DELIVERY',
  severity: 'MEDIUM',
  description: 'Atrasou',
  orderId: null,
  reportedBy: null,
  evidenceUrls: null,
  resolved: false,
  resolvedAt: null,
  resolutionNotes: null,
  createdAt: new Date('2026-12-10T12:00:00Z'),
} as unknown as Incident;

describe('Editar incidente', () => {
  it('a tabela tem botão Editar que entrega o incidente', () => {
    const onEdit = vi.fn();
    render(<IncidentDesktopTable incidents={[incident]} onResolve={vi.fn()} onEdit={onEdit} onDelete={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Editar incidente/i }));
    expect(onEdit).toHaveBeenCalledWith(incident);
  });

  it('o diálogo vem preenchido e salva a descrição alterada', () => {
    const onSave = vi.fn();
    render(<EditIncidentDialog incident={incident} onOpenChange={vi.fn()} onSave={onSave} isPending={false} />);
    const campo = screen.getByLabelText(/Descrição do incidente/i) as HTMLTextAreaElement;
    expect(campo.value).toBe('Atrasou');
    fireEvent.change(campo, { target: { value: 'Atrasou 2h por trânsito' } });
    fireEvent.click(screen.getByRole('button', { name: /Salvar/i }));
    expect(onSave).toHaveBeenCalledWith({ type: 'LATE_DELIVERY', severity: 'MEDIUM', description: 'Atrasou 2h por trânsito' });
  });

  it('não deixa salvar com descrição vazia', () => {
    render(<EditIncidentDialog incident={incident} onOpenChange={vi.fn()} onSave={vi.fn()} isPending={false} />);
    fireEvent.change(screen.getByLabelText(/Descrição do incidente/i), { target: { value: '   ' } });
    expect(screen.getByRole('button', { name: /Salvar/i })).toHaveProperty('disabled', true);
  });
});
