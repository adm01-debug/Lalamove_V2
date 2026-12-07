import { useState } from 'react';
import { Eye, EyeOff, RefreshCw } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface UapiTokenPairFormProps {
  accessToken: string;
  refreshToken: string;
  onAccessTokenChange: (value: string) => void;
  onRefreshTokenChange: (value: string) => void;
  onSubmit: () => void;
  isPending: boolean;
  accessPlaceholder?: string;
  refreshPlaceholder?: string;
  submitLabel?: string;
  pendingLabel?: string;
  /** stacked = um campo por linha (mobile-first); inline = campos lado a lado */
  layout?: 'stacked' | 'inline';
}

/**
 * Par access token + refresh token da UAPI (etapa 171): mesma UI usada em
 * /uapi-settings e /lalamove-settings, que antes mantinham duas copias.
 * A visibilidade e compartilhada — o toggle mostra os dois campos.
 */
export function UapiTokenPairForm({
  accessToken,
  refreshToken,
  onAccessTokenChange,
  onRefreshTokenChange,
  onSubmit,
  isPending,
  accessPlaceholder = 'Cole o token aqui...',
  refreshPlaceholder = 'Cole o refresh token aqui...',
  submitLabel = 'Atualizar Token',
  pendingLabel = 'Atualizando...',
  layout = 'stacked',
}: UapiTokenPairFormProps) {
  const [show, setShow] = useState(false);
  const disabled = isPending || !accessToken.trim() || !refreshToken.trim();

  const accessField = (
    <div className={cn('relative', layout === 'inline' && 'flex-1')}>
      <Input
        placeholder={accessPlaceholder}
        type={show ? 'text' : 'password'}
        autoComplete="off"
        value={accessToken}
        onChange={(e) => onAccessTokenChange(e.target.value)}
        className="font-mono text-sm pr-10"
      />
      <button
        type="button"
        onClick={() => setShow(!show)}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
        aria-label={show ? 'Ocultar token' : 'Mostrar token'}
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );

  const refreshField = (
    <Input
      placeholder={refreshPlaceholder}
      type={show ? 'text' : 'password'}
      autoComplete="off"
      value={refreshToken}
      onChange={(e) => onRefreshTokenChange(e.target.value)}
      className={cn('font-mono text-sm', layout === 'inline' && 'flex-1')}
    />
  );

  const submit = (
    <Button onClick={onSubmit} disabled={disabled}>
      {isPending ? (
        <>
          <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
          {pendingLabel}
        </>
      ) : (
        submitLabel
      )}
    </Button>
  );

  if (layout === 'inline') {
    return (
      <div className="flex flex-col sm:flex-row gap-2">
        {accessField}
        {refreshField}
        {submit}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {accessField}
      {refreshField}
      {submit}
    </div>
  );
}
