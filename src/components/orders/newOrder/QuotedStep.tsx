import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AlertTriangle, Clock, DollarSign, MapPin, RefreshCw, Zap } from 'lucide-react';
import { useQuotationExpiry } from '@/hooks/useQuotationExpiry';
import { formatCurrency } from '@/lib/format';
import type { NewOrderFormState, PriceChange, QuotationResult } from './tipos';

interface QuotedStepProps {
  quotation: QuotationResult;
  form: Pick<
    NewOrderFormState,
    | 'pickupAddress'
    | 'deliveryAddress'
    | 'senderName'
    | 'senderPhone'
    | 'recipientName'
    | 'recipientPhone'
  >;
  error: string | null;
  /** E407: corrida pendente de aprovacao da Coordenacao de Logistica. */
  aguardoAprovacao?: string | null;
  priceChange: PriceChange | null;
  onBack: () => void;
  onConfirm: () => void;
  onRequote: () => void;
}

// ---------------------------------------------------------------------------
// QuotedStep — displays the Lalamove quotation with a live expiry countdown.
// A quotation typically expires in ~5 minutes; we disable "Confirmar" once
// expired and offer a one-click re-quote using the same form payload.
// ---------------------------------------------------------------------------
export function QuotedStep({
  quotation,
  form,
  aguardoAprovacao,
  error,
  priceChange,
  onBack,
  onConfirm,
  onRequote,
}: QuotedStepProps) {
  const expiry = useQuotationExpiry(quotation.expiresAt);

  const badgeTone = expiry.isExpired
    ? 'bg-destructive/15 text-destructive border-destructive/30'
    : expiry.isCritical
      ? 'bg-warning/15 text-warning border-warning/30'
      : 'bg-success/15 text-success border-success/30';

  return (
    <div className="space-y-4 pt-2">
      <div className="p-4 rounded-xl border bg-success/5 border-success/20 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-muted-foreground">Cotação</span>
          {quotation.expiresAt ? (
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-xs font-medium ${badgeTone}`}
              aria-live="polite"
              aria-label={expiry.isExpired ? 'Cotação expirada' : `Expira em ${expiry.formatted}`}
            >
              <Clock aria-hidden="true" className="w-3 h-3" />
              {expiry.isExpired ? 'Expirada' : `Expira em ${expiry.formatted}`}
            </span>
          ) : (
            <Badge variant="success">Aprovada</Badge>
          )}
        </div>
        <div className="flex items-center gap-2">
          <DollarSign aria-hidden="true" className="w-5 h-5 text-success" />
          <span className="text-2xl font-bold text-foreground">
            {formatCurrency(parseFloat(quotation.totalFee), quotation.totalFeeCurrency)}
          </span>
        </div>
        <div className="text-xs text-muted-foreground space-y-1">
          <p>ID Cotação: <code className="font-mono">{quotation.quotationId}</code></p>
          {quotation.expiresAt && (
            <p>Expira em: {new Date(quotation.expiresAt).toLocaleString('pt-BR')}</p>
          )}
        </div>
      </div>

      <div className="space-y-2 text-sm">
        <div className="flex items-start gap-2">
          <MapPin aria-hidden="true" className="w-4 h-4 text-info mt-0.5" />
          <div>
            <p className="text-xs text-muted-foreground">Coleta</p>
            <p className="text-foreground">{form.pickupAddress}</p>
            <p className="text-muted-foreground">{form.senderName} · {form.senderPhone}</p>
          </div>
        </div>
        <div className="flex items-start gap-2">
          <MapPin aria-hidden="true" className="w-4 h-4 text-success mt-0.5" />
          <div>
            <p className="text-xs text-muted-foreground">Entrega</p>
            <p className="text-foreground">{form.deliveryAddress}</p>
            <p className="text-muted-foreground">{form.recipientName} · {form.recipientPhone}</p>
          </div>
        </div>
      </div>

      {expiry.isExpired && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-warning/10 border border-warning/30 text-warning text-sm">
          <AlertTriangle aria-hidden="true" className="w-4 h-4 shrink-0" />
          Esta cotação expirou. Ao confirmar, uma nova cotação será solicitada automaticamente.
        </div>
      )}

      {priceChange && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-warning/10 border border-warning/30 text-warning text-sm">
          <AlertTriangle aria-hidden="true" className="w-4 h-4 shrink-0" />
          O preço mudou na revalidação: de {priceChange.from} para {priceChange.to}. Confirme novamente para prosseguir com o novo valor.
        </div>
      )}

      {aguardoAprovacao && (
        <div role="status" className="flex items-center gap-2 p-3 rounded-lg bg-warning/10 border border-warning/30 text-warning text-sm">
          <Clock aria-hidden="true" className="w-4 h-4 shrink-0" />
          {aguardoAprovacao} Nenhuma chamada foi feita à Lalamove: a Coordenação de Logística precisa aprovar esta corrida em Aprovações de corrida.
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-destructive text-sm">
          <AlertTriangle aria-hidden="true" className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" onClick={onBack}>Voltar</Button>
        <Button variant="outline" onClick={onRequote}>
          <RefreshCw aria-hidden="true" className="w-4 h-4 mr-2" />
          Recotar
        </Button>
        <Button variant="gradient" onClick={onConfirm}>
          <Zap aria-hidden="true" className="w-4 h-4 mr-2" />
          {expiry.isExpired ? 'Revalidar e confirmar' : 'Confirmar Pedido'}
        </Button>
      </div>
    </div>
  );
}
