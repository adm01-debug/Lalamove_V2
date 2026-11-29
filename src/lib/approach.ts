/**
 * Faixas de raio e ETA de aproximacao aceitas pelo gatilho de aviso
 * "motorista chegando". Mesmos limites de supabase/functions/_shared/schemas.ts.
 */
export const APPROACH_RADIUS_RANGE = { min: 50, max: 5000 } as const;
export const APPROACH_ETA_RANGE = { min: 1, max: 60 } as const;

export type ApproachValidationResult = { valid: true; value: number | null } | { valid: false; error: string };

function validateNumberInRange(
  input: string,
  range: { min: number; max: number },
  label: string,
  unit: string,
): ApproachValidationResult {
  const raw = input.trim();
  if (!raw) return { valid: true, value: null };
  if (!/^\d+$/.test(raw)) return { valid: false, error: `${label} deve ser um numero inteiro em ${unit}` };
  const value = Number(raw);
  if (value < range.min || value > range.max) {
    return { valid: false, error: `${label} deve ficar entre ${range.min} e ${range.max} ${unit}` };
  }
  return { valid: true, value };
}

/** Vazio = usar o padrao do motorista/sistema. */
export function validateApproachRadius(input: string): ApproachValidationResult {
  return validateNumberInRange(input, APPROACH_RADIUS_RANGE, 'Raio de aproximacao', 'metros');
}

export function validateApproachEta(input: string): ApproachValidationResult {
  return validateNumberInRange(input, APPROACH_ETA_RANGE, 'ETA de aproximacao', 'minutos');
}
