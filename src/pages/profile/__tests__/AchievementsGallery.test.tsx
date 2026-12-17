import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

/**
 * `ACHIEVEMENTS` e `RARITY_COLORS` so eram lidos dentro do proprio hook (toast de
 * desbloqueio e contador de pontos): nenhuma tela listava as conquistas, entao o
 * "3/10" de /approvals nao tinha como ser consultado.
 */
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null }) }));

const sistemaMock = vi.fn();
vi.mock('@/hooks/useAchievementsSystem', async () => {
  const real = await vi.importActual<typeof import('@/hooks/useAchievementsSystem')>(
    '@/hooks/useAchievementsSystem',
  );
  return { ...real, useAchievementsSystem: () => sistemaMock() };
});

import { AchievementsGallery } from '../AchievementsGallery';
import { ACHIEVEMENTS } from '@/hooks/useAchievementsSystem';

describe('AchievementsGallery', () => {
  it('lista todas as conquistas e marca as bloqueadas', () => {
    sistemaMock.mockReturnValue({
      hasAchievement: (id: string) => id === 'first_approval',
      totalPoints: 10,
      unlockedAchievements: new Set(['first_approval']),
    });
    render(<AchievementsGallery />);

    const total = Object.keys(ACHIEVEMENTS).length;
    expect(screen.getByText(`1 de ${total} desbloqueadas · 10 pontos`)).toBeTruthy();
    expect(screen.getByText('Primeira Aprovação')).toBeTruthy();
    expect(screen.getAllByText('· bloqueada')).toHaveLength(total - 1);
  });

  it('conta zero quando nada foi desbloqueado', () => {
    sistemaMock.mockReturnValue({
      hasAchievement: () => false,
      totalPoints: 0,
      unlockedAchievements: new Set(),
    });
    render(<AchievementsGallery />);

    const total = Object.keys(ACHIEVEMENTS).length;
    expect(screen.getAllByText('· bloqueada')).toHaveLength(total);
  });
});
