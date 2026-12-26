import { useState } from 'react';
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
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { AlertTriangle, ShieldCheck, ShieldX } from 'lucide-react';

export type PermanentDecision = {
  kind: 'whitelist' | 'blacklist';
  driverName: string;
};

interface Props {
  decision: PermanentDecision | null;
  isProcessing: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}

/**
 * Etapa 189 (M-094): whitelist e blacklist valiam no primeiro clique e ficavam
 * para sempre, inclusive quando o clique foi errado, e o motivo do bloqueio era
 * opcional (caia em "Bloqueado manualmente"). O dialogo fica aqui, na pagina,
 * e nao no cartao, para cobrir tambem o card movel.
 */
export function PermanentDecisionDialog({ decision, isProcessing, onCancel, onConfirm }: Props) {
  return (
    <AlertDialog open={!!decision} onOpenChange={(open) => { if (!open) onCancel(); }}>
      <AlertDialogContent>
        {/* key: cada abertura remonta o formulario com o motivo em branco. */}
        <PermanentDecisionForm
          key={`${decision?.kind ?? 'none'}-${decision?.driverName ?? ''}`}
          decision={decision}
          isProcessing={isProcessing}
          onConfirm={onConfirm}
        />
      </AlertDialogContent>
    </AlertDialog>
  );
}

function PermanentDecisionForm({ decision, isProcessing, onConfirm }: Omit<Props, 'onCancel'>) {
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const isBlacklist = decision?.kind === 'blacklist';

  const motivoVazio = isBlacklist && reason.trim().length === 0;

  return (
    <>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <AlertTriangle aria-hidden="true" className={isBlacklist ? 'h-5 w-5 text-destructive' : 'h-5 w-5 text-warning'} />
            {isBlacklist ? 'Bloquear motorista permanentemente?' : 'Confiar neste motorista permanentemente?'}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {isBlacklist ? (
              <>
                <strong className="text-foreground">{decision?.driverName ?? 'Este motorista'}</strong> vai
                para a blacklist e fica bloqueado em todos os pedidos, presentes e futuros. O motivo fica
                registrado na decisão.
              </>
            ) : (
              <>
                <strong className="text-foreground">{decision?.driverName ?? 'Este motorista'}</strong> entra
                na whitelist e passa a ser aprovado automaticamente nos pedidos futuros, sem análise de risco.
              </>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {isBlacklist && (
          <div className="space-y-2">
            <Label htmlFor="blacklist-reason">Motivo do bloqueio</Label>
            <Textarea
              id="blacklist-reason"
              value={reason}
              onChange={(e) => { setReason(e.target.value); setTouched(true); }}
              placeholder="Ex.: documento falsificado, cobrança indevida, carga avariada"
              rows={2}
              className="resize-none"
              aria-invalid={touched && motivoVazio}
              // 3.3.1: o campo se declarava invalido sem dizer por que. O texto do
              // erro ja existia na tela, so nao estava ligado a ele. Mesmo padrao
              // de src/components/ui/form-field.tsx:73.
              aria-describedby={touched && motivoVazio ? 'blacklist-reason-erro' : undefined}
            />
            {touched && motivoVazio && (
              <p id="blacklist-reason-erro" role="alert" className="text-xs text-destructive">Informe o motivo — ele fica no histórico da decisão.</p>
            )}
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          Dá para desfazer logo depois, clicando em <strong>Desfazer</strong> no aviso que aparece na tela.
        </p>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isProcessing}>Cancelar</AlertDialogCancel>
          {isBlacklist ? (
            <AlertDialogAction
              disabled={isProcessing || motivoVazio}
              onClick={(e) => { e.preventDefault(); if (!motivoVazio) onConfirm(reason.trim()); }}
              className="bg-destructive hover:bg-destructive/90"
            >
              <ShieldX aria-hidden="true" className="mr-2 h-4 w-4" />
              {isProcessing ? 'Bloqueando...' : 'Bloquear'}
            </AlertDialogAction>
          ) : (
            <Button
              disabled={isProcessing}
              onClick={() => onConfirm('')}
              className="bg-success text-success-foreground hover:bg-success/90"
            >
              <ShieldCheck aria-hidden="true" className="mr-2 h-4 w-4" />
              {isProcessing ? 'Confian...' : 'Confiar'}
            </Button>
          )}
        </AlertDialogFooter>
    </>
  );
}
