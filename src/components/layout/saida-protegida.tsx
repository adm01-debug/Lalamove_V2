import { useCallback, useMemo, useRef, useState } from 'react';
import { ConfirmarDescarte } from '@/components/ui/confirmar-descarte';
import { CtxBloqueio, type ContextoBloqueio } from '@/hooks/useDirtyTracker';
import { CtxSaida } from '@/components/layout/saida-protegida-contexto';
import { useTransicaoDeRota } from '@/hooks/useTransicaoDeRota';
import { marcarVia } from '@/hooks/useRegistroDeNavegacao';
import { trackNavigation } from '@/services/navigationTelemetry';

/**
 * Item 278 / UX-125: o `BrowserRouter` nao tem `useBlocker`, entao trocar de
 * tela pelo menu ou por um atalho perdia o formulario sem aviso. O provider
 * fica acima do menu e do conteudo; a tela registra o proprio "descartar" e
 * qualquer navegacao programatica passa por `sairPara`.
 */
export function SaidaProtegidaProvider({ children }: { children: React.ReactNode }) {
  // UX-060: toda troca de tela pelo menu, FAB ou atalho passa por aqui e ganha
  // View Transition quando o movimento nao foi reduzido.
  const navigate = useTransicaoDeRota();
  const [destinoPendente, setDestinoPendente] = useState<string | null>(null);
  // Contador de telas sujas: o clique do aviso e o do menu chegam antes do React
  // repintar, entao a fonte de verdade e uma ref (nao alimenta o render).
  const sujasRef = useRef(0);
  // Mesma caixa para as duas pontas: a tela grava o "descartar" e o aviso le.
  const descartarRef = useRef<(() => void) | null>(null);
  const destinoPendenteRef = useRef<string | null>(null);

  const marcar = useCallback((sujo: boolean) => {
    sujasRef.current = Math.max(0, sujasRef.current + (sujo ? 1 : -1));
  }, []);

  const registrarDescartar = useCallback((descartar: (() => void) | null) => {
    descartarRef.current = descartar;
  }, []);

  const bloqueio = useMemo<ContextoBloqueio>(
    () => ({ marcar, registrarDescartar }),
    [marcar, registrarDescartar],
  );

  const sairPara = useCallback((destino: string) => {
    if (sujasRef.current > 0) {
      // Etapa 167: quantas vezes o aviso de "sair sem salvar" apareceu.
      trackNavigation({ event: 'guard_blocked', to_path: destino, via: 'menu' });
      destinoPendenteRef.current = destino;
      setDestinoPendente(destino);
      return;
    }
    // Quem navega pelo menu/FAB/atalho: a telemetria usa a marca na troca de rota.
    marcarVia('menu');
    navigate(destino);
  }, [navigate]);

  // Le tudo por ref, nao por estado: o `AlertDialogAction` e um `Close` do Radix
  // e o clique chega antes do React repintar o provider, entao o `onDescartar`
  // que ele ve e o do render anterior — que carrega o `destinoPendente` antigo.
  const confirmarDescarte = () => {
    const destino = destinoPendenteRef.current;
    destinoPendenteRef.current = null;
    descartarRef.current?.();
    setDestinoPendente(null);
    if (destino) navigate(destino);
  };

  return (
    <CtxSaida.Provider value={{ sairPara }}>
      <CtxBloqueio.Provider value={bloqueio}>
        {children}
        <ConfirmarDescarte
          open={destinoPendente !== null}
          onOpenChange={(aberto) => {
            if (!aberto) {
              // "Continuar editando": esquece tambem o destino pendente, senao a
              // proxima navegacao reabriria o aviso mesmo sem nada sujo.
              destinoPendenteRef.current = null;
              setDestinoPendente(null);
            }
          }}
          onDescartar={confirmarDescarte}
          titulo="Sair desta tela?"
          descricao="Ha alteracoes nao salvas aqui. Se sair agora, elas serao perdidas."
          rotuloDescartar="Sair sem salvar"
        />
      </CtxBloqueio.Provider>
    </CtxSaida.Provider>
  );
}
