import { useState } from 'react';
import { Loader2, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { traduzirMotivo, useSendManualMessage } from '@/hooks/useSendManualMessage';

const LIMITE = 1000;

type Aviso = { tom: 'ok' | 'atencao' | 'erro'; texto: string };

/**
 * Etapa 132 do plano de mensageria: campo para o operador escrever ao motorista
 * do pedido. O envio tem confirmacao em dois passos - mensagem para motorista
 * nao tem desfazer, e o operador costuma estar com o pedido aberto no meio de
 * outra tratativa.
 */
export function ManualMessageComposer({
  orderId,
  driverName,
}: {
  orderId: string;
  driverName?: string;
}) {
  const [texto, setTexto] = useState('');
  const [confirmando, setConfirmando] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const envio = useSendManualMessage(orderId);

  const limpo = texto.trim();
  const podeEnviar = limpo.length > 0 && limpo.length <= LIMITE && !envio.isPending;

  function enviar() {
    envio.mutate(limpo, {
      onSuccess: (resultado) => {
        if (resultado.outcome === 'sent') {
          setAviso({ tom: 'ok', texto: 'Mensagem enviada para o motorista.' });
          setTexto('');
        } else if (resultado.outcome === 'blocked') {
          setAviso({ tom: 'atencao', texto: traduzirMotivo(resultado.reason) });
        } else {
          setAviso({
            tom: 'erro',
            texto: `Nao saiu: ${traduzirMotivo(resultado.reason)}`,
          });
        }
        setConfirmando(false);
      },
      onError: (erro: Error) => {
        setAviso({ tom: 'erro', texto: erro.message || 'Falha ao enviar a mensagem.' });
        setConfirmando(false);
      },
    });
  }

  return (
    <div className="mt-3 pt-3 border-t border-border/40 space-y-2">
      <label htmlFor={`mensagem-manual-${orderId}`} className="text-xs font-medium text-muted-foreground">
        Escrever para o motorista
        {driverName ? <span className="font-normal"> ({driverName})</span> : null}
      </label>
      <Textarea
        id={`mensagem-manual-${orderId}`}
        value={texto}
        onChange={(evento) => {
          setTexto(evento.target.value);
          setAviso(null);
          setConfirmando(false);
        }}
        maxLength={LIMITE}
        rows={2}
        placeholder="Ex.: o portao 2 esta fechado, use a entrada da rua de tras."
        className="text-sm resize-none"
        disabled={envio.isPending}
      />

      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">
          {texto.length}/{LIMITE}
        </span>
        {!confirmando && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!podeEnviar}
            onClick={() => setConfirmando(true)}
          >
            <Send aria-hidden="true" className="w-3.5 h-3.5 mr-1.5" />
            Enviar mensagem
          </Button>
        )}
      </div>

      {confirmando && (
        <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-2 space-y-2">
          <p className="text-xs text-amber-300">
            Enviar esta mensagem{driverName ? ` para ${driverName}` : ' ao motorista'} agora? O
            envio nao pode ser desfeito.
          </p>
          <div className="flex items-center gap-2">
            <Button type="button" size="sm" disabled={envio.isPending} onClick={enviar}>
              {envio.isPending ? (
                <Loader2 aria-hidden="true" className="w-3.5 h-3.5 mr-1.5 animate-spin" />
              ) : (
                <Send aria-hidden="true" className="w-3.5 h-3.5 mr-1.5" />
              )}
              Confirmar envio
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={envio.isPending}
              onClick={() => setConfirmando(false)}
            >
              Cancelar
            </Button>
          </div>
        </div>
      )}

      {aviso && (
        <p
          role="status"
          className={`text-xs ${
            aviso.tom === 'ok'
              ? 'text-emerald-400'
              : aviso.tom === 'atencao'
                ? 'text-amber-400'
                : 'text-destructive'
          }`}
        >
          {aviso.texto}
        </p>
      )}
    </div>
  );
}
