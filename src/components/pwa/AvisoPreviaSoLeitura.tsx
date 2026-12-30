import { ShieldAlert } from 'lucide-react';
import { avisoPreviaSoLeitura } from '@/lib/previaSoLeitura';

// E212: a previa da Vercel usa o mesmo ref de producao que a producao. Aqui a
// pessoa ve, antes de tentar gravar, que aquele ambiente nao grava nada.
export function AvisoPreviaSoLeitura() {
  const aviso = avisoPreviaSoLeitura();
  if (!aviso) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-0 left-0 right-0 z-[101] bg-amber-500 text-amber-950 animate-slide-down"
    >
      <div className="container mx-auto px-4 py-2 flex items-center justify-center gap-2">
        <ShieldAlert aria-hidden="true" className="h-4 w-4 shrink-0" />
        <span className="text-sm font-medium">{aviso}</span>
      </div>
    </div>
  );
}
