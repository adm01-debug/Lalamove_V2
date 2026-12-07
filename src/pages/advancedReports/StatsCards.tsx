import { motion } from 'framer-motion';
import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { itemVariants } from './constantes';

export function KpiCard({ icon: Icon, label, value, hint }: {
  icon: React.ElementType; label: string; value: string; hint?: string;
}) {
  return (
    <motion.div variants={itemVariants}>
      <Card variant="glass" hover="border" className="overflow-hidden">
        <CardContent className="p-5 flex items-center gap-4">
          <div className="p-3 rounded-xl bg-primary/10 text-primary shrink-0">
            <Icon className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p title={label} className="text-sm text-muted-foreground truncate">{label}</p>
            <p className="text-2xl font-bold text-foreground">{value}</p>
            {hint && <p title={hint} className="text-xs text-muted-foreground truncate">{hint}</p>}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

export function CompareStat({ label, current, delta, suffix, positiveIsGood }: {
  label: string; current: string; delta: number; suffix: string; positiveIsGood: boolean;
}) {
  const isFlat = delta === 0;
  const isUp = delta > 0;
  const isGood = isFlat ? true : isUp === positiveIsGood;
  const Icon = isFlat ? Minus : isUp ? TrendingUp : TrendingDown;
  const toneClass = isFlat
    ? 'text-muted-foreground'
    : isGood
      ? 'text-success'
      : 'text-destructive';
  return (
    <div className="rounded-xl border border-border/50 bg-card/40 p-4">
      <p title={label} className="text-sm text-muted-foreground truncate">{label}</p>
      <p className="text-xl font-bold text-foreground">{current}</p>
      <div className={`flex items-center gap-1 text-sm font-medium ${toneClass}`}>
        <Icon className="w-3.5 h-3.5" />
        <span>
          {isUp ? '+' : ''}
          {delta}
          {suffix}
        </span>
      </div>
    </div>
  );
}
