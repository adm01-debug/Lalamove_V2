import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface MapeamentoColunaProps {
  id: string;
  rotulo: string;
  value: string | null;
  headers: string[];
  onChange: (valor: string | null) => void;
  permitirNenhuma?: boolean;
}

/** Escolha de qual coluna do CSV alimenta cada campo (item 234). */
export function MapeamentoColuna({
  id,
  rotulo,
  value,
  headers,
  onChange,
  permitirNenhuma,
}: MapeamentoColunaProps) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs">
        {rotulo}
      </Label>
      <Select
        value={value ?? '__nenhuma__'}
        onValueChange={(v) => onChange(v === '__nenhuma__' ? null : v)}
      >
        <SelectTrigger id={id} aria-label={rotulo}>
          <SelectValue placeholder="Selecione a coluna" />
        </SelectTrigger>
        <SelectContent>
          {permitirNenhuma && <SelectItem value="__nenhuma__">Nenhuma</SelectItem>}
          {headers.map((h) => (
            <SelectItem key={h} value={h}>
              {h}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
