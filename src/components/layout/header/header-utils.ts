/**
 * Helpers do cabecalho (etapa 108), fora dos arquivos de componente para nao
 * quebrar o Fast Refresh.
 */
import { AlertTriangle, CheckCircle, XCircle } from 'lucide-react';

export type SeverityConfig = {
  icon: typeof XCircle;
  color: string;
  bg: string;
  border: string;
  glow: string;
};

export const getSeverityConfig = (severity: string): SeverityConfig => {
  switch (severity) {
    case 'CRITICAL':
      return {
        icon: XCircle,
        color: 'text-destructive',
        bg: 'bg-destructive/10',
        border: 'border-destructive/30',
        glow: 'shadow-destructive/20',
      };
    case 'WARNING':
      return {
        icon: AlertTriangle,
        color: 'text-warning',
        bg: 'bg-warning/10',
        border: 'border-warning/30',
        glow: 'shadow-warning/20',
      };
    default:
      return {
        icon: CheckCircle,
        color: 'text-info',
        bg: 'bg-info/10',
        border: 'border-info/30',
        glow: 'shadow-info/20',
      };
  }
};

/** Simbolo de atalho correto (⌘ no macOS, Ctrl nos demais). */
export function getShortcutSymbol(platform?: string): string {
  const alvo = platform ?? (typeof navigator !== 'undefined' ? navigator.platform : '');
  return /Mac|iPhone|iPad|iPod/.test(alvo) ? '\u2318' : 'Ctrl+';
}