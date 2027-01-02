
import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { MessageSquare, Share2, Square, X } from 'lucide-react';
import { Order } from '@/types';
import { openExternal } from '@/lib/html';
import { toConversaUrl } from '@/lib/phone';
import { codigoSeguro } from '@/lib/saidaSegura';
import { toast } from 'sonner';
import { destinatariosDoLote, type DestinatarioDoLote } from './batchWhatsApp';

/** Quantas janelas o navegador costuma liberar por gesto do usuario. */
const LIMITE_JANELAS_NAVEGADOR = 5;

type ResumoLote = { destinatarios: DestinatarioDoLote[]; semContato: number };

/**
 * UX-139: estado do disparo da serie de janelas. `total` conta so os telefones
 * validos; `restantes` cai a cada janela aberta ou cancelada, para a barra
 * mostrar o andamento e oferecer o "Parar" no meio do caminho.
 */
type ProgressoLote = { total: number; restantes: number; abertos: number; semTelefone: number };

interface BatchActionsToolbarProps {
  selectedOrders: Order[];
  onClear: () => void;
}

export function BatchActionsToolbar({ selectedOrders, onClear }: BatchActionsToolbarProps) {
  // Etapa 178: o envio em lote abria o WhatsApp de um pedido de cada vez por
  // `setTimeout` + `confirm()`. Os timers seguiam vivos depois de fechar a
  // barra ou trocar a selecao, e cada `confirm` travava a thread.
  const pendentesRef = useRef<number[]>([]);
  // UX-139: resumo do lote (quantos abrem, quantos ficam sem contato) antes de
  // disparar as janelas do WhatsApp.
  const [resumoLote, setResumoLote] = useState<ResumoLote | null>(null);
  // UX-139: enquanto a serie de janelas roda, a barra vira o painel de progresso
  // com o botao "Parar"; `null` = nenhuma serie em andamento.
  const [progressoLote, setProgressoLote] = useState<ProgressoLote | null>(null);
  const cancelarPendentes = () => {
    pendentesRef.current.forEach((id) => window.clearTimeout(id));
    pendentesRef.current = [];
  };

  // UX-139: os `setTimeout` da serie morriam durante o teste, entre a serie
  // terminar e o desmonte, e chamavam `openExternal`/`setState`. Cancelar no
  // desmonte evita o React de outro arquivo de teste mexer no timer.
  useEffect(() => cancelarPendentes, []);

  const count = selectedOrders.length;
  if (count === 0) return null;

  const handleWhatsAppBatch = () => {
    // A-FE-06: o aviso de coleta e do fornecedor. Antes o codigo caia em
    // `order.customerPhone`, e o cliente recebia a mensagem operacional.
    const { destinatarios, semContato } = destinatariosDoLote(selectedOrders);

    if (destinatarios.length === 0) {
      toast.error('Nenhum pedido selecionado possui contato de fornecedor.');
      return;
    }

    // UX-139: abrir N conversas de uma vez e irreversivel na tela; o resumo vem
    // antes, com quantos abrem, quantos ficam sem contato e o limite do navegador.
    setResumoLote({ destinatarios, semContato });
  };

  const abrirConversasDoLote = (destinatarios: DestinatarioDoLote[]) => {
    setResumoLote(null);
    cancelarPendentes();

    // UX-139: telefone invalido e descartado ANTES da serie, para o progresso
    // ("restantes") contar so o que realmente vai abrir janela.
    const links = destinatarios.map(({ phone, message, rotulo }) => ({
      link: toConversaUrl(phone, message),
      rotulo,
    }));
    const validos = links.filter((item): item is { link: string; rotulo: string } =>
      Boolean(item.link),
    );
    const semTelefone = links.length - validos.length;

    if (validos.length === 0) {
      toast.error(`Nenhum telefone válido no lote. Pedidos sem telefone: ${semTelefone}.`);
      return;
    }

    if (semTelefone > 0) {
      links.forEach(({ link, rotulo }) => {
        if (!link) toast.error(`Telefone inválido para o pedido ${rotulo}.`);
      });
    }

    // O estado sobe antes da primeira janela para o contador nao pular o item 0.
    setProgressoLote({ total: validos.length, restantes: validos.length, abertos: 0, semTelefone });
    toast.info(`Abrindo conversa de ${validos.length} fornecedor(es)...`);

    validos.forEach(({ link }, index) => {
      // O primeiro abre direto; os demais em sequencia, porque o navegador
      // bloqueia varias janelas no mesmo clique.
      const abrir = () => {
        openExternal(link);
        setProgressoLote((atual) =>
          atual ? { ...atual, restantes: atual.restantes - 1, abertos: atual.abertos + 1 } : atual,
        );
      };
      if (index === 0) {
        abrir();
      } else {
        const timer = window.setTimeout(() => {
          pendentesRef.current = pendentesRef.current.filter((id) => id !== timer);
          abrir();
        }, 500 * index);
        pendentesRef.current.push(timer);
      }
    });
  };

  /**
   * UX-139: para a serie no meio. As janelas ja abertas ficam abertas (nao da
   * para fechar aba de outro site), mas os `setTimeout` restantes sao
   * cancelados na hora e a barra avisa quantas abriram e quantas ficaram.
   */
  const pararConversasDoLote = () => {
    cancelarPendentes();
    setProgressoLote((atual) => {
      if (!atual) return atual;
      toast.info(
        `Série interrompida: ${atual.abertos} conversa(s) aberta(s) e ${atual.restantes} não abriram.`,
      );
      return null;
    });
  };

  const handleShareTracking = () => {
    // FE-076: o link oficial so vem do `shareLink` da propria Lalamove. Montar
    // `track.lalamove.com/<id>` na mao dava um endereco que nao abre; pedido
    // sem link oficial fica de fora da copia e e contado no aviso.
    const comLink = selectedOrders.filter((o) => Boolean(o.shareLink));
    const semLink = selectedOrders.length - comLink.length;

    if (comLink.length === 0) {
      toast.error('Nenhum pedido selecionado tem link de rastreamento oficial.');
      return;
    }

    const trackingLinks = comLink
      .map((o) => `${codigoSeguro(o.internalOrderId) || o.lalamoveId}: ${o.shareLink}`)
      .join('\n');
    navigator.clipboard.writeText(trackingLinks).then(
      () => toast.success(
        semLink > 0
          ? `Links copiados: ${comLink.length}. Sem link oficial: ${semLink}.`
          : 'Links de rastreamento copiados para a área de transferência!',
      ),
    ).catch(() => toast.error('Não foi possível copiar: permissão de clipboard negada.'));
  };

  const handleClear = () => {
    cancelarPendentes();
    onClear();
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 100, opacity: 0 }}
        className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-[95%] max-w-2xl"
      >
        {progressoLote ? (
          /* UX-139: durante a serie a barra mostra o andamento e o "Parar".
             Sem isso o operador ficava refem dos 500 ms por conversa. */
          <div
            role="status"
            aria-live="polite"
            className="bg-card/95 backdrop-blur-xl border border-primary/20 shadow-2xl rounded-2xl p-3 md:p-4 space-y-2"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold">
                  Abrindo conversas: {progressoLote.abertos} de {progressoLote.total}
                </p>
                <p className="text-xs text-muted-foreground">
                  Faltam {progressoLote.restantes} conversa(s).
                  {progressoLote.semTelefone > 0
                    ? ` ${progressoLote.semTelefone} pedido(s) ficaram de fora por telefone inválido.`
                    : ''}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="h-9 gap-2 shrink-0 border-destructive/40 text-destructive hover:bg-destructive/10"
                onClick={pararConversasDoLote}
              >
                <Square className="w-4 h-4" aria-hidden="true" />
                Parar
              </Button>
            </div>
            <div
              className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={progressoLote.total}
              aria-valuenow={progressoLote.abertos}
              aria-label="Conversas abertas"
            >
              <div
                className="h-full bg-primary transition-all"
                style={{ width: `${(progressoLote.abertos / progressoLote.total) * 100}%` }}
              />
            </div>
          </div>
        ) : (
        <div className="bg-card/95 backdrop-blur-xl border border-primary/20 shadow-2xl rounded-2xl p-3 md:p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-primary text-primary-foreground w-8 h-8 rounded-full flex items-center justify-center font-bold shadow-lg shrink-0">
              {count}
            </div>
            <div className="hidden sm:block">
              <p className="text-sm font-semibold">Pedidos Selecionados</p>
              <p className="text-xs text-muted-foreground">Ações em massa disponíveis</p>
            </div>
          </div>

          <div className="flex items-center gap-1 md:gap-2">
            <Button 
              variant="outline" 
              size="sm" 
              className="h-9 gap-2 border-primary/20 hover:bg-primary/10"
              onClick={handleWhatsAppBatch}
            >
              <MessageSquare aria-hidden="true" className="w-4 h-4 text-green-500" />
              <span className="hidden xs:inline">WhatsApp</span>
            </Button>

            <Button 
              variant="outline" 
              size="sm" 
              className="h-9 gap-2 border-primary/20 hover:bg-primary/10"
              onClick={handleShareTracking}
            >
              <Share2 aria-hidden="true" className="w-4 h-4 text-blue-500" />
              <span className="hidden xs:inline">Links</span>
            </Button>

            <div className="h-6 w-px bg-border mx-1 hidden sm:block" />

            <Button aria-label="Limpar seleção" 
              variant="ghost" 
              size="icon" 
              className="h-9 w-9 text-muted-foreground hover:text-foreground"
              onClick={handleClear}
            >
              <X aria-hidden="true" className="w-4 h-4" />
            </Button>
          </div>
        </div>
        )}
      </motion.div>

      {/* UX-139: resumo antes de abrir as conversas. Fora do motion.div para o
          dialogo nao herdar a animacao de entrada da barra. */}
      <AlertDialog open={resumoLote !== null} onOpenChange={(aberto) => !aberto && setResumoLote(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Enviar aviso de coleta aos fornecedores?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                <p>O resumo do lote é:</p>
                <ul className="list-disc pl-5 space-y-1 text-left">
                  <li>
                    Abre <strong>{resumoLote?.destinatarios.length ?? 0}</strong> conversa(s) no
                    WhatsApp.
                  </li>
                  <li>
                    <strong>{resumoLote?.semContato ?? 0}</strong> pedido(s) ficam de fora por não
                    ter contato de fornecedor — o cliente nunca recebe este aviso.
                  </li>
                  <li>
                    Cada conversa fica <strong>aberta na sua tela</strong> com o aviso de coleta já
                    escrito.
                  </li>
                  {(resumoLote?.destinatarios.length ?? 0) > LIMITE_JANELAS_NAVEGADOR && (
                    <li>
                      Acima de {LIMITE_JANELAS_NAVEGADOR} conversas o navegador pode bloquear as
                      janelas; confira a aba de bloqueio de pop-up.
                    </li>
                  )}
                </ul>
                <p>Nada é enviado sozinho: quem aperta enviar em cada conversa é você.</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => resumoLote && abrirConversasDoLote(resumoLote.destinatarios)}
            >
              Abrir conversas
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AnimatePresence>
  );
}
