import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useSegundoFatorObrigatorio } from '@/hooks/useSegundoFatorObrigatorio';

/**
 * Aviso que leva cada pessoa a cadastrar o segundo fator antes de a chave ser
 * ligada. Aparece no topo das telas que leem dado protegido; some sozinho
 * quando a conta tem fator verificado ou quando a chave ainda esta desligada.
 */
export function AvisoSegundoFator() {
  const { precisaCadastrar } = useSegundoFatorObrigatorio();
  if (!precisaCadastrar) return null;

  return (
    <Alert variant="destructive" role="status" className="mb-4">
      <ShieldAlert className="h-4 w-4" aria-hidden="true" />
      <AlertTitle>Cadastre o segundo fator</AlertTitle>
      <AlertDescription className="flex flex-wrap items-center gap-3">
        <span>
          Sem o segundo fator, o telefone e os cadastros externos param de abrir quando a
          exigência for ligada. O cadastro leva dois minutos.
        </span>
        <Button asChild size="sm" variant="outline">
          <Link to="/mfa-enroll">Cadastrar agora</Link>
        </Button>
      </AlertDescription>
    </Alert>
  );
}
