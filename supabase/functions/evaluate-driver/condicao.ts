/**
 * Item 888: o avaliador de condicao de regra ficou sem teste enquanto decidia
 * bloqueio de motorista. Extraido para modulo puro — `index.ts` importa daqui —
 * para ser testavel sem subir o servidor.
 */

export interface CondicaoDeRegra {
  field: string;
  operator: string;
  value: number;
}

/** Subconjunto do motorista que as regras consultam. */
export interface MotoristaDaRegra {
  total_deliveries?: number | null;
  completed_deliveries?: number | null;
  failed_deliveries?: number | null;
  cancelled_deliveries?: number | null;
  rating?: number | null;
  risk_score?: number | null;
  failure_rate?: number | null;
  success_rate?: number | null;
  avg_delay_minutes?: number | null;
  created_at?: string | null;
  external_rating?: number | null;
  external_total_deliveries?: number | null;
  external_success_rate?: number | null;
}

export function evaluateCondition(
  driver: MotoristaDaRegra,
  incidentCount: number,
  condition: CondicaoDeRegra,
  agora: number = Date.now(),
): boolean {
  const { field, operator, value } = condition;

  let fieldValue: number;

  switch (field) {
    case 'total_deliveries':
      fieldValue = driver.total_deliveries || 0;
      break;
    case 'completed_deliveries':
      fieldValue = driver.completed_deliveries || 0;
      break;
    case 'failed_deliveries':
      fieldValue = driver.failed_deliveries || 0;
      break;
    case 'cancelled_deliveries':
      fieldValue = driver.cancelled_deliveries || 0;
      break;
    case 'rating':
      fieldValue = driver.rating || 5;
      break;
    case 'risk_score':
      fieldValue = driver.risk_score || 0;
      break;
    case 'failure_rate':
      fieldValue = driver.failure_rate || 0;
      break;
    case 'success_rate':
      fieldValue = driver.success_rate || 100;
      break;
    case 'avg_delay_minutes':
      fieldValue = driver.avg_delay_minutes || 0;
      break;
    case 'incident_count':
      fieldValue = incidentCount;
      break;
    // A-040: estes três eram oferecidos na tela de regras e caíam no `default`,
    // deixando a regra "Ativa" e muda. Implementados aqui, que é quem decide.
    case 'completion_rate': {
      const base = driver.total_deliveries || 0;
      // Sem histórico não há taxa a acusar: regra não casa em vez de punir o novo.
      if (base === 0) return false;
      fieldValue = ((driver.completed_deliveries || 0) / base) * 100;
      break;
    }
    case 'days_since_registration': {
      const cadastro = driver.created_at ? new Date(driver.created_at).getTime() : NaN;
      // Sem data de cadastro não há como afirmar que o motorista é novo: regra não casa.
      if (!Number.isFinite(cadastro)) return false;
      fieldValue = (agora - cadastro) / 86_400_000;
      break;
    }
    case 'external_rating':
      fieldValue = driver.external_rating ?? 0;
      break;
    case 'external_total_deliveries':
      fieldValue = driver.external_total_deliveries ?? 0;
      break;
    case 'external_success_rate':
      fieldValue = driver.external_success_rate ?? 0;
      break;
    default:
      return false;
  }

  switch (operator) {
    case 'less_than':
    case '<':
      return fieldValue < value;
    case 'less_than_or_equal':
    case '<=':
      return fieldValue <= value;
    case 'greater_than':
    case '>':
      return fieldValue > value;
    case 'greater_than_or_equal':
    case '>=':
      return fieldValue >= value;
    case 'equals':
    case '=':
    case '==':
      return fieldValue === value;
    case 'not_equals':
    case '!=':
      return fieldValue !== value;
    default:
      return false;
  }
}
