import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { getUrgencyLevel } from '@/lib/urgency';
import { WaitingTimeCounter } from '@/components/approvals/WaitingTimeCounter';
import { UrgencyIndicator } from '@/components/approvals/UrgencyIndicator';

// 6 min: atenção (âmbar) · 20 min: urgente (azul) · 40 min: crítico (vermelho).
// Antes da correção os dois componentes discordavam: o contador pintava 20 e 6
// com a MESMA classe (não dava para distinguir na fila) e o indicador tinha
// um 5º nível "Atrasado" que só este componente conhecia.
const CASES = [
  { minutos: 6, nivel: 'attention', label: 'Atenção' },
  { minutos: 20, nivel: 'urgent', label: 'Urgente' },
  { minutos: 40, nivel: 'critical', label: 'Crítico' },
] as const;

function solicitadoHa(minutos: number) {
  return new Date(Date.now() - minutos * 60_000);
}

describe('fila de aprovações — escala de urgência única', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-04T12:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it.each(CASES)('$minutos min → nível $nivel', ({ minutos, nivel }) => {
    expect(getUrgencyLevel(minutos)).toBe(nivel);
  });

  it('limiares são exatamente 5, 15 e 30 minutos', () => {
    expect(getUrgencyLevel(4)).toBe('normal');
    expect(getUrgencyLevel(5)).toBe('attention');
    expect(getUrgencyLevel(14)).toBe('attention');
    expect(getUrgencyLevel(15)).toBe('urgent');
    expect(getUrgencyLevel(29)).toBe('urgent');
    expect(getUrgencyLevel(30)).toBe('critical');
    expect(getUrgencyLevel(60)).toBe('critical');
  });

  it.each(CASES)('$minutos min: contador e indicador concordam', ({ minutos, nivel, label }) => {
    const requestedAt = solicitadoHa(minutos);

    const { container: contador } = render(<WaitingTimeCounter requestedAt={requestedAt} />);
    const classeContador = contador.firstElementChild?.className ?? '';

    render(<UrgencyIndicator requestedAt={requestedAt} variant="badge" />);
    expect(screen.getByText(label)).toBeTruthy();

    const esperado = {
      attention: 'bg-warning',
      urgent: 'bg-info',
      critical: 'bg-destructive',
    }[nivel];

    expect(classeContador).toContain(esperado);
  });

  it('atenção e urgente têm cores diferentes no contador (bug do mesmo tom)', () => {
    const { container: atencao } = render(<WaitingTimeCounter requestedAt={solicitadoHa(6)} />);
    const { container: urgente } = render(<WaitingTimeCounter requestedAt={solicitadoHa(20)} />);

    expect(atencao.firstElementChild?.className).not.toBe(urgente.firstElementChild?.className);
  });

  it('40 min não cai no rótulo "Atrasado" que a escala oficial não tem', () => {
    render(<UrgencyIndicator requestedAt={solicitadoHa(40)} variant="badge" />);
    expect(screen.queryByText(/Atrasado/)).toBeNull();
    expect(screen.getByText('Crítico')).toBeTruthy();
  });
});