import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { ConfirmarDescarte } from '@/components/ui/confirmar-descarte';
import { Stepper } from '@/components/ui/stepper';
import { CheckCircle2, Loader2, Zap } from 'lucide-react';
import { useDirtyTracker, useGuardDeSaida } from '@/hooks/useDirtyTracker';
import { useBloquearVoltar } from '@/components/layout/voltar-bloqueado-contexto';
import { NewOrderFormView } from './newOrder/NewOrderFormView';
import { QuotedStep } from './newOrder/QuotedStep';
import { initialNewOrderForm } from './newOrder/constantes';
import { useNewOrderController } from './newOrder/useNewOrderController';
import { cancelarTarefa, concluirTarefa, iniciarTarefa, trackNavigation } from '@/services/navigationTelemetry';

/** UX-118: etapas visiveis no wizard; `quoting`/`quoted` caem na cotacao. */
const ETAPAS_PEDIDO = [
  { id: 'dados', rotulo: 'Dados' },
  { id: 'cotacao', rotulo: 'Cotação' },
  { id: 'pedido', rotulo: 'Pedido' },
] as const;

interface NewOrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

/**
 * Novo pedido Lalamove. A fachada `useNewOrderController` guarda estado, cotações e
 * criação; este arquivo só decide qual passo aparece (form, cotação, criação, sucesso).
 * UI fica em `./newOrder/` — ver etapa 166 do plano.
 */
export function NewOrderDialog({ open, onOpenChange, onSuccess }: NewOrderDialogProps) {
  const c = useNewOrderController({ onOpenChange, onSuccess });
  const busy = c.step === 'quoting' || c.step === 'creating';
  const etapaAtual =
    c.step === 'form' ? 'dados' : c.step === 'creating' || c.step === 'done' ? 'pedido' : 'cotacao';
  // UX-123 / UX-126: fechar com dado digitado pede confirmacao, e F5/fechar aba
  // avisa enquanto houver dado no formulario.
  const sujo = useDirtyTracker(c.form, initialNewOrderForm);
  const [confirmarSaida, setConfirmarSaida] = useState(false);

  useGuardDeSaida(open && sujo);
  // Item 611 (UX-037): durante cotacao/criacao o Voltar global fica travado.
  useBloquearVoltar(open && busy, 'Aguarde a cotacao terminar para voltar');

  // Etapa 171 (KPI 4): em que passo do novo pedido o operador para.
  // Etapa 170 (KPI 3): `criar_pedido` vai do primeiro passo (`form`) ao sucesso.
  useEffect(() => {
    if (!open) return;
    trackNavigation({ event: 'wizard_step', to_path: '/orders', via: c.step });
    if (c.step === 'form') iniciarTarefa('criar_pedido');
    if (c.step === 'done') concluirTarefa('criar_pedido');
  }, [open, c.step]);

  const fecharSemSalvar = () => {
    if (open) {
      trackNavigation({ event: 'wizard_abandon', to_path: '/orders', via: c.step });
      cancelarTarefa('criar_pedido');
    }
    setConfirmarSaida(false);
    onOpenChange(false);
    c.resetAll();
  };

  const pedirFechamento = () => {
    if (busy) return;
    if (sujo) {
      setConfirmarSaida(true);
      return;
    }
    fecharSemSalvar();
  };

  return (
    <>
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (busy) return;
        if (!v && sujo) {
          setConfirmarSaida(true);
          return;
        }
        onOpenChange(v);
        if (!v) c.resetAll();
      }}
    >
      {/* UX-124: o Esc e tratado pelo Radix e fechava o wizard sem passar
          pelo `onOpenChange`; com dado digitado ele agora pede a mesma
          confirmacao de descarte que o X e o botao Cancelar. */}
      <DialogContent
        className="sm:max-w-lg max-h-[95vh] overflow-y-auto"
        onEscapeKeyDown={(e) => {
          if (!sujo) return;
          e.preventDefault();
          setConfirmarSaida(true);
        }}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Zap aria-hidden="true" className="w-5 h-5 text-primary animate-pulse" />
            Novo Pedido (Lalamove Guardian)
          </DialogTitle>
          <DialogDescription>
            {c.step === 'form' && 'Preencha os dados para solicitar uma cotação.'}
            {c.step === 'quoting' && 'Obtendo cotação da Lalamove...'}
            {c.step === 'quoted' && 'Revise a cotação e confirme o pedido.'}
            {c.step === 'creating' && 'Criando pedido na Lalamove...'}
            {c.step === 'done' && 'Pedido criado com sucesso!'}
          </DialogDescription>
        </DialogHeader>

        <Stepper etapas={ETAPAS_PEDIDO} atual={etapaAtual} rotuloAcessivel="Etapas do novo pedido" className="px-1" />

        {/* Success State */}
        {c.step === 'done' && (
          <div className="flex flex-col items-center gap-3 py-8">
            <div className="w-16 h-16 rounded-full bg-success/20 flex items-center justify-center">
              <CheckCircle2 aria-hidden="true" className="w-8 h-8 text-success" />
            </div>
            <p className="text-lg font-semibold text-foreground">Pedido Criado!</p>
            <p className="text-sm text-muted-foreground">O pedido foi enviado para a Lalamove.</p>
          </div>
        )}

        {/* Quotation Result */}
        {c.step === 'quoted' && c.quotation && (
          <QuotedStep
            quotation={c.quotation}
            form={c.form}
            error={c.error}
            priceChange={c.priceChange}
            aguardoAprovacao={c.aguardoAprovacao}
            onBack={() => { c.setStep('form'); c.setQuotation(null); c.setError(null); }}
            onConfirm={c.handleCreateOrder}
            onRequote={() => { c.setQuotation(null); c.setError(null); void c.handleGetQuotation(); }}
          />
        )}

        {/* Loading States */}
        {busy && (
          <div className="flex flex-col items-center gap-3 py-8">
            <Loader2 aria-hidden="true" className="w-10 h-10 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">
              {c.step === 'quoting' ? 'Calculando cotação...' : 'Criando pedido...'}
            </p>
          </div>
        )}

        {/* Form */}
        {c.step === 'form' && <NewOrderFormView controller={c} onCancel={pedirFechamento} />}
        {/* UX-122: o operador precisa saber que o pedido digitado esta guardado. */}
        {c.step === 'form' && (
          <p className="text-right text-xs text-muted-foreground" aria-live="polite">
            {c.rascunhoSalvoEm
              ? `Rascunho salvo às ${new Date(c.rascunhoSalvoEm).toLocaleTimeString('pt-BR', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}`
              : ''}
          </p>
        )}
      </DialogContent>
    </Dialog>

    <ConfirmarDescarte
      open={confirmarSaida}
      onOpenChange={setConfirmarSaida}
      onDescartar={fecharSemSalvar}
      titulo="Descartar este pedido?"
      descricao="Os dados preenchidos serao perdidos. Nada foi enviado para a Lalamove ainda."
    />
    </>
  );
}
