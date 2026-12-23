import type { AtribuicaoDeExperimento } from '@/lib/experiment';
import { rotuloDoBraco, viaComAtribuicao } from '@/lib/experiment';

/**
 * Etapa 178: como a PROXIMA troca de rota foi feita + o braco do experimento
 * que a tela exibiu. `via` ja sai no formato do banco
 * (`menu|back-button-label=icone+texto`); `rotulo` e o texto legivel do braco.
 */
export interface MarcacaoDeExperimento {
  via: string;
  experimento: string | null;
  variante: string | null;
  rotulo: string | null;
}

/** Usa a atribuicao mais recente registrada pela tela; sem ela, nada muda. */
export function resolverMarcacao(
  viaBase: string,
  atribuicoes: readonly AtribuicaoDeExperimento[],
): MarcacaoDeExperimento {
  const ativa = atribuicoes.length > 0 ? atribuicoes[atribuicoes.length - 1] : null;
  if (!ativa) return { via: viaBase, experimento: null, variante: null, rotulo: null };
  return {
    via: viaComAtribuicao(viaBase, ativa),
    experimento: ativa.chave,
    variante: ativa.variante,
    rotulo: rotuloDoBraco(ativa),
  };
}
