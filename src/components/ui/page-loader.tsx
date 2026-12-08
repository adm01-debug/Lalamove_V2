import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PageLoaderProps {
  className?: string;
  message?: string;
}

export function PageLoader({ className, message = 'Carregando...' }: PageLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn('flex flex-col items-center justify-center min-h-[50vh] gap-4', className)}
    >
      {/* Animated background glow */}
      <div className="relative">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/30 to-accent/20 rounded-full blur-2xl animate-pulse" />
        
        {/* Spinner container */}
        <div className="relative p-4 rounded-2xl bg-gradient-to-br from-card/80 to-card/50 backdrop-blur-sm border border-border/50 shadow-xl animate-scale-in">
          <Loader2 aria-hidden="true" className="w-8 h-8 text-primary animate-spin" />
        </div>
      </div>

      {/* Loading message */}
      <p className="text-sm text-muted-foreground font-medium animate-fade-in">
        {message}
      </p>

      {/* Progress dots */}
      <div aria-hidden="true" className="flex gap-1.5">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="w-2 h-2 rounded-full bg-primary/50 animate-pulse"
            style={{ animationDelay: `${i * 200}ms` }}
          />
        ))}
      </div>
    </div>
  );
}

// Minimal inline loader for smaller sections
export function InlineLoader({ className }: { className?: string }) {
  return (
    <div role="status" aria-live="polite" className={cn('flex items-center justify-center p-8', className)}>
      <Loader2 aria-hidden="true" className="w-6 h-6 text-primary animate-spin" />
      <span className="sr-only">Carregando...</span>
    </div>
  );
}
