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

  // `.current` (e nao o ref inteiro): a tela escreve em `registro.atual`, e o
  // aviso le o mesmo objeto — passar o ref faria as duas pontas apontarem para
  // caixas diferentes.
  const bloqueio = useMemo<ContextoBloqueio>(
    () => ({ marcar, registro: registro.current }),
    [marcar],
  );

  // `telasSujas` tambem em ref: o `AlertDialogAction` e um `Close` do Radix e
  // dispara o `onDescartar` antes do React repintar este componente, entao o
  // `useCallback` antigo ainda enxergaria o contador de antes do clique.
  const sujasRef = useRef(telasSujas);
  sujasRef.current = telasSujas;
  const destinoPendenteRef = useRef<string | null>(null);

  const sairPara = useCallback((destino: string) => {
    if (sujasRef.current > 0) {
      destinoPendenteRef.current = destino;
      setDestinoPendente(destino);
      return;
    }
    navigate(destino);
  }, [navigate]);

  // Le tudo por ref, nao por estado: o `AlertDialogAction` e um `Close` do Radix
  // e o clique chega antes do React repintar o provider, entao o `onDescartar`
  // que ele ve e o do render anterior — que carrega o `destinoPendente` antigo.
  const confirmarDescarte = () => {
    const destino = destinoPendenteRef.current;
    destinoPendenteRef.current = null;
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
