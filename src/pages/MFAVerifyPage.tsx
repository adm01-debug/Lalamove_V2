import { useNavigate, useLocation } from 'react-router-dom';
import { MFAVerify } from '@/components/auth/MFAVerify';

export default function MFAVerifyPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || '/';

  return (
    <div className="min-h-dvh bg-background flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute inset-0 mesh-gradient opacity-50" />
      <div className="absolute inset-0 noise" />

      <div className="relative z-10 w-full max-w-md">
        <h1 className="sr-only">Verificação em duas etapas</h1>
        <MFAVerify 
          onSuccess={() => navigate(from, { replace: true })}
          // Item 464: cancelar nao pode jogar quem ja esta logado de volta na
          // tela de login — antes o destino guardado por ProtectedRoute era
          // perdido e o usuario tinha que refazer o caminho. `replace` evita
          // que o botao Voltar reabra a verificacao cancelada.
          onCancel={() => navigate(from, { replace: true })}
        />
      </div>
    </div>
  );
}
