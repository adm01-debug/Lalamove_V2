import * as React from "react";

import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export interface FormFieldProps {
  /** Texto visivel do rotulo. */
  label: string;
  /**
   * Render-prop com os atributos de conexao. O filho precisa espalhar
   * `props` no controle para que `id`, `aria-describedby` e `aria-invalid`
   * cheguem ao elemento real.
   */
  children: (props: ControlProps) => React.ReactNode;
  /** Mensagem de erro. Quando presente, liga `aria-invalid` e `aria-describedby`. */
  error?: string;
  /** Texto de ajuda sempre visivel, lido junto com o campo. */
  hint?: string;
  required?: boolean;
  className?: string;
  /** Conteudo alinhado a direita do rotulo (ex.: link "Esqueceu a senha?"). */
  action?: React.ReactNode;
  /** Id fixo so para quando o controle precisa de um id previsivel (ex.: ancoras). */
  id?: string;
}

export interface ControlProps {
  id: string;
  "aria-invalid": boolean;
  "aria-describedby"?: string;
  "aria-required"?: boolean;
}

/**
 * Etapa 115 do PLANO_FRONTEND_190_ETAPAS: campo de formulario padrao.
 * Gera o id com `useId`, associa `label` ao controle e liga a mensagem de
 * erro ao campo por `aria-describedby`/`aria-invalid` (etapas 114 e 132).
 */
export function FormField({ label, children, error, hint, required, className, id, action }: FormFieldProps) {
  const generatedId = React.useId();
  const fieldId = id ?? `field-${generatedId}`;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  const controlProps: ControlProps = {
    id: fieldId,
    "aria-invalid": Boolean(error),
    "aria-describedby": describedBy,
    ...(required ? { "aria-required": true } : {}),
  };

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-0.5">
          <Label htmlFor={fieldId}>{label}</Label>
          {required && (
            <span aria-hidden="true" className="text-destructive">
              *
            </span>
          )}
        </div>
        {action}
      </div>
      {children(controlProps)}
      {hint && (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
