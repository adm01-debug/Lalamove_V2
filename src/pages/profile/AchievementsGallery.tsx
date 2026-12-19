import { Trophy, Lock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import {
  ACHIEVEMENTS,
  RARITY_COLORS,
  useAchievementsSystem,
  type Achievement,
  type AchievementRarity,
} from '@/hooks/useAchievementsSystem';

/**
 * As 10 conquistas existiam desde sempre e nenhuma tela listava: o contador em
 * /approvals (`AchievementPoints`) mostrava "3/10" sem nenhum jeito de saber
 * quais sao as 10 nem o que falta para desbloquear.
 */
const RARIDADE_LABEL: Record<AchievementRarity, string> = {
  common: 'Comum',
  uncommon: 'Incomum',
  rare: 'Rara',
  epic: 'Épica',
  legendary: 'Lendária',
};

function CartaoDaConquista({
  conquista,
  desbloqueada,
}: {
  conquista: Achievement;
  desbloqueada: boolean;
}) {
  const cores = RARITY_COLORS[conquista.rarity];
  const Icone = desbloqueada ? conquista.icon : Lock;

  return (
    <li
      className={cn(
        'flex gap-3 p-3 rounded-lg border',
        desbloqueada ? `${cores.bg} ${cores.border}` : 'bg-secondary/20 border-border/50 opacity-60',
      )}
    >
      <div className="p-2 rounded-lg bg-background/60 h-fit">
        <Icone className={cn('w-4 h-4', desbloqueada ? cores.text : 'text-muted-foreground')} />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground">{conquista.title}</p>
        <p className="text-xs text-muted-foreground">{conquista.description}</p>
        <div className="flex items-center gap-2 mt-1.5">
          <Badge variant="outline" className={cn('text-xs', desbloqueada && cores.text)}>
            {RARIDADE_LABEL[conquista.rarity]}
          </Badge>
          <span className="text-xs text-muted-foreground">{conquista.points} pts</span>
          {!desbloqueada && <span className="text-xs text-muted-foreground">· bloqueada</span>}
        </div>
      </div>
    </li>
  );
}

export function AchievementsGallery() {
  const { hasAchievement, totalPoints, unlockedAchievements } = useAchievementsSystem();
  const conquistas = Object.values(ACHIEVEMENTS);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Trophy aria-hidden="true" className="w-5 h-5" />
          Conquistas
        </CardTitle>
        <CardDescription>
          {unlockedAchievements.size} de {conquistas.length} desbloqueadas · {totalPoints} pontos
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {conquistas.map((conquista) => (
            <CartaoDaConquista
              key={conquista.id}
              conquista={conquista}
              desbloqueada={hasAchievement(conquista.id)}
            />
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
