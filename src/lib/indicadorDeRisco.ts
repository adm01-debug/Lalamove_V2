/**
 * A-FE-10: os alertas preditivos mostravam "Probabilidade 87%" com numeros
 * inventados no codigo (`65 + driversAtRisk * 5`, `100 - onTimeRate + 10`,
 * valores fixos como 75 e 95). Nao ha modelo estatistico por tras: o
 * percentual dava aparencia de previsao medida e nao era.
 *
 * O que o sistema realmente sabe e a gravidade dos dados que dispararam o
 * alerta. Isso vira nivel qualitativo, sem percentual.
 */
export type NivelDeRisco = 'BAIXO' | 'MEDIO' | 'ALTO' | 'CRITICO';

const ORDEM: Record<NivelDeRisco, number> = {
  BAIXO: 1,
  MEDIO: 2,
  ALTO: 3,
  CRITICO: 4,
};

/** Rotulo para a tela — nunca numero, para nao parecer probabilidade medida. */
export const ROTULO_DO_NIVEL: Record<NivelDeRisco, string> = {
  BAIXO: 'Baixo',
  MEDIO: 'Médio',
  ALTO: 'Alto',
  CRITICO: 'Crítico',
};

/** Peso do nivel, usado so para ordenar a lista de alertas. */
export function pesoDoNivel(nivel: NivelDeRisco): number {
  return ORDEM[nivel];
}

/**
 * Deriva o nivel de uma contagem contra dois limiares. Abaixo do primeiro e
 * BAIXO; entre eles MEDIO; no ou acima do segundo ALTO. `critico` promove
 * para CRITICO quando a condicao ja e grave por si.
 */
export function nivelPorContagem(
  valor: number,
  limiarMedio: number,
  limiarAlto: number,
  critico = false,
): NivelDeRisco {
  if (critico) return 'CRITICO';
  if (valor >= limiarAlto) return 'ALTO';
  if (valor >= limiarMedio) return 'MEDIO';
  return 'BAIXO';
}

/** Nivel a partir do impacto ja calculado do alerta, quando nao ha contagem melhor. */
export function nivelPorImpacto(impacto: 'low' | 'medium' | 'high' | 'critical'): NivelDeRisco {
  switch (impacto) {
    case 'critical': return 'CRITICO';
    case 'high': return 'ALTO';
    case 'medium': return 'MEDIO';
    default: return 'BAIXO';
  }
}
