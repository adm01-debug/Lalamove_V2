import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ConfirmarDescarte } from '@/components/ui/confirmar-descarte';
import { CtxBloqueio, type ContextoBloqueio } from '@/hooks/useDirtyTracker';

interface SaidaProtegida {
  /** Navega, pedindo confirmacao antes se a tela atual tiver dado nao salvo. */
  sairPara: (destino: string) => void;
}

const CtxSaida = createContext<SaidaProtegida | null>(null);

/**
 * Item 278 / UX-125: o `BrowserRouter` nao tem `useBlocker`, entao trocar de
 * tela pelo menu ou por um atalho perdia o formulario sem aviso. O provider
 * fica acima do menu e do conteudo; a tela registra o proprio "descartar" e
 * qualquer navegacao programatica passa por `sairPara`.
 */
export function SaidaProtegidaProvider({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const [telasSujas, setTelasSujas] = useState(0);
  const [destinoPendente, setDestinoPendente] = useState<string | null>(null);
  // Mesma caixa para as duas pontas: a tela grava o "descartar" e o aviso lê.
  const registro = useRef<{ atual: (() => void) | null }>({ atual: null });

  const marcar = useCallback((sujo: boolean) => {
    setTelasSujas((atual) => Math.max(0, atual + (sujo ? 1 : -1)));
  }, []);

  const bloqueio = useMemo<ContextoBloqueio>(
    () => ({ marcar, registro }),
    [marcar],
  );

  // `telasSujas` tambem em ref: o `AlertDialogAction` e um `Close` do Radix e
  // dispara o `onDescartar` antes do React repintar este componente, entao o
  // `useCallback` antigo ainda enxergaria o contador de antes do clique.
  const sujasRef = useRef(telasSujas);
  sujasRef.current = telasSujas;

  const sairPara = useCallback((destino: string) => {
    if (sujasRef.current > 0) {
      setDestinoPendente(destino);
      return;
    }
    navigate(destino);
  }, [navigate]);

  const confirmarDescarte = () => {
    const destino = destinoPendente;
    // Le pelo ref, nao pelo estado: o `AlertDialogAction` e um `Close` do Radix e
    // o clique pode chegar antes do React repintar o provider.
    console.log('CONF', typeof registro.current.atual, telasSujas, sujasRef.current);
    registro.current.atual?.();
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
            if (!aberto) setDestinoPendente(null);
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

/** Fora do provider (testes, telas soltas) navega direto, sem bloquear. */
export function useSaidaProtegida(): SaidaProtegida {
  const ctx = useContext(CtxSaida);
  const navigate = useNavigate();
  return ctx ?? { sairPara: (destino: string) => navigate(destino) };
}
