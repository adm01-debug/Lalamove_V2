
import { useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { MessageSquare, Share2, X } from 'lucide-react';
import { Order } from '@/types';
import { openExternal } from '@/lib/html';
import { toConversaUrl } from '@/lib/phone';
import { toast } from 'sonner';
import { destinatariosDoLote } from './batchWhatsApp';

interface BatchActionsToolbarProps {
  selectedOrders: Order[];
  onClear: () => void;
}

export function BatchActionsToolbar({ selectedOrders, onClear }: BatchActionsToolbarProps) {
  // Etapa 178: o envio em lote abria o WhatsApp de um pedido de cada vez por
  // `setTimeout` + `confirm()`. Os timers seguiam vivos depois de fechar a
  // barra ou trocar a selecao, e cada `confirm` travava a thread.
  const pendentesRef = useRef<number[]>([]);
  const cancelarPendentes = () => {
    pendentesRef.current.forEach((id) => window.clearTimeout(id));
    pendentesRef.current = [];
  };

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

    cancelarPendentes();
    toast.info(
      semContato > 0
        ? `Abrindo conversa de ${destinatarios.length} fornecedor(es). Sem contato de fornecedor: ${semContato}.`
        : `Abrindo conversa de ${destinatarios.length} fornecedor(es)...`,
    );

    let abertos = 0;
    let invalidos = 0;
    destinatarios.forEach(({ phone, message, rotulo }, index) => {
      const link = toConversaUrl(phone, message);

      if (!link) {
        invalidos += 1;
        toast.error(`Telefone inválido para o pedido ${rotulo}.`);
        return;
      }

      // O primeiro abre direto; os demais em sequencia, porque o navegador
      // bloqueia varias janelas no mesmo clique.
      const abrir = () => {
        openExternal(link);
        abertos += 1;
      };
      if (index === 0) {
        abrir();
      } else {
        const timer = window.setTimeout(() => {
          pendentesRef.current = pendentesRef.current.filter((id) => id !== timer);
          abrir();
          if (abertos + invalidos === destinatarios.length) {
            toast.success(`Conversas abertas: ${abertos}. Pedidos sem telefone: ${invalidos}.`);
          }
        }, 500 * index);
        pendentesRef.current.push(timer);
      }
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
      .map((o) => `${o.internalOrderId}: ${o.shareLink}`)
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
              <MessageSquare className="w-4 h-4 text-green-500" />
              <span className="hidden xs:inline">WhatsApp</span>
            </Button>

            <Button 
              variant="outline" 
              size="sm" 
              className="h-9 gap-2 border-primary/20 hover:bg-primary/10"
              onClick={handleShareTracking}
            >
              <Share2 className="w-4 h-4 text-blue-500" />
              <span className="hidden xs:inline">Links</span>
            </Button>

            <div className="h-6 w-px bg-border mx-1 hidden sm:block" />

            <Button aria-label="Limpar seleção" 
              variant="ghost" 
              size="icon" 
              className="h-9 w-9 text-muted-foreground hover:text-foreground"
              onClick={handleClear}
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
