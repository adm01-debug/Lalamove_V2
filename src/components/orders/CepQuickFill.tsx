import { useId, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Loader2, Search, MapPin } from 'lucide-react';
import { toast } from 'sonner';
import { lookupCep, composeAddress, type ViaCepAddress } from '@/lib/cep';
import { maskCep, validateCep } from '@/lib/masks';

interface CepQuickFillProps {
  /** Cor do ícone/label — segue o token semântico do fluxo (coleta/entrega). */
  accent?: 'info' | 'success';
  label?: string;
  /** Recebe o endereço formatado final e o CEP mascarado (para persistência). */
  onResolved: (formattedAddress: string, cep: string, base: ViaCepAddress) => void;
}

/**
 * Campo de CEP com máscara, validação e busca ViaCEP. Após localizar
 * o CEP, coleta número + complemento e devolve o endereço normalizado.
 */
export function CepQuickFill({ accent = 'info', label = 'CEP', onResolved }: CepQuickFillProps) {
  const [cep, setCep] = useState('');
  const [loading, setLoading] = useState(false);
  const [base, setBase] = useState<ViaCepAddress | null>(null);
  const [number, setNumber] = useState('');
  const [complement, setComplement] = useState('');
  const [error, setError] = useState<string | null>(null);
  const uid = useId();

  const validation = validateCep(cep);
  const accentClass = accent === 'success' ? 'text-success' : 'text-info';

  const handleLookup = async () => {
    if (!validation.valid) {
      setError(validation.error);
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const result = await lookupCep(validation.digits);
      setBase(result);
      onResolved(result.formatted, result.cep, result);
      toast.success('CEP localizado', { description: result.formatted });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao consultar CEP';
      setError(msg);
      setBase(null);
    } finally {
      setLoading(false);
    }
  };

  const handleDetails = (nextNumber: string, nextComplement: string) => {
    setNumber(nextNumber);
    setComplement(nextComplement);
    if (base) {
      const formatted = composeAddress(base, { number: nextNumber, complement: nextComplement });
      onResolved(formatted, base.cep, base);
    }
  };

  return (
    <div className="space-y-2 rounded-md border border-border/60 bg-muted/30 p-2">
      <Label htmlFor={`${uid}-cep`} className="text-xs flex items-center gap-1">
        <MapPin className={`w-3 h-3 ${accentClass}`} aria-hidden="true" />
        {label}
      </Label>
      <div className="flex items-center gap-2">
        <Input
          id={`${uid}-cep`}
          value={cep}
          onChange={(e) => setCep(maskCep(e.target.value))}
          placeholder="00000-000"
          inputMode="numeric"
          maxLength={9}
          aria-invalid={cep.length > 0 && !validation.valid}
          // 3.3.1: o erro ja existia na tela, mas solto — sem ligacao com o campo
          // e sem role, nada chegava a quem usa leitor de tela.
          aria-describedby={error ? `${uid}-erro` : undefined}
        />
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={handleLookup}
          disabled={!validation.valid || loading}
          aria-label="Buscar endereço por CEP"
        >
          {loading ? <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin" /> : <Search aria-hidden="true" className="w-4 h-4" />}
        </Button>
      </div>
      {/* Mesmo padrao de src/components/ui/form-field.tsx:73. */}
      {error && <p id={`${uid}-erro`} role="alert" className="text-xs text-destructive">{error}</p>}
      {base && (
        <div className="space-y-2">
          {/* 4.1.3: o endereco resolvido aparecia em silencio, e junto com ele
              surgiam os campos Numero/Complemento. A regiao viva anuncia os dois
              de uma vez, entao quem nao ve a tela sabe o que foi preenchido e o
              que ainda falta. */}
          <p className="text-xs text-muted-foreground" aria-live="polite">
            {base.logradouro ? `${base.logradouro}, ` : ''}
            {base.bairro ? `${base.bairro}, ` : ''}
            {base.cidade} - {base.uf}
            <span className="sr-only">. Complete número e complemento.</span>
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="space-y-1">
              <Label htmlFor={`${uid}-number`} className="text-xs">Número</Label>
              <Input
                id={`${uid}-number`}
                value={number}
                onChange={(e) => handleDetails(e.target.value.replace(/[^\w\s\-/]/g, '').slice(0, 10), complement)}
                placeholder="123"
                inputMode="numeric"
              />
            </div>
            <div className="space-y-1 col-span-2">
              <Label htmlFor={`${uid}-complement`} className="text-xs">Complemento (opcional)</Label>
              <Input
                id={`${uid}-complement`}
                value={complement}
                onChange={(e) => handleDetails(number, e.target.value.slice(0, 60))}
                placeholder="Apto 42, Bloco B"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
