/**
 * Etapa 178 (UX-178): infraestrutura minima de A/B, sem servico externo.
 *
 * A variante e sorteada por hash de `userId:chave`: o mesmo usuario cai sempre
 * no mesmo grupo daquele experimento (estavel entre visitas) e a divisao fica
 * ~50/50 entre os bracos. Sem usuario logado nao ha como manter o grupo
 * estavel, entao a atribuicao e `null` e a tela fica no comportamento atual.
 *
 * IMPORTANTE: `hashDaAtribuicao` e o formato `${userId}:${chave}` sao
 * espelhados no banco por `public.navegacao_indice_experimento` (migration
 * 20261218191000) para o painel comparar os dois bracos a partir do user_id.
 * Mudar a formula aqui exige mudar a funcao SQL e rodar o teste de paridade.
 */

export interface AtribuicaoDeExperimento {
  /** Nome do experimento (ex.: `back-button-label`). */
  chave: string;
  /** Indice 0..n-1 do braco sorteado. */
  indice: number;
  /** Identificador do braco (`icone`, `icone+texto`, `com`, `sem`, ...). */
  variante: string;
  /** `<chave>=<variante>`, pronto para o campo `via` do evento. */
  marca: string;
}

/** Etapa 179 (UX-179): A = seta sozinha; B = seta + "Voltar para <destino>". */
export const EXPERIMENTO_ROTULO_VOLTAR = 'back-button-label';
export const VARIANTES_ROTULO_VOLTAR = ['icone', 'icone+texto'] as const;

/** Etapa 180 (UX-180): A = FAB com acao primaria; B = sem FAB. */
export const EXPERIMENTO_FAB_MOBILE = 'fab-mobile';
export const VARIANTES_FAB_MOBILE = ['com', 'sem'] as const;

/** Hash FNV-1a de 32 bits: espalha ids parecidos e e estavel entre execucoes. */
export function hashDaAtribuicao(semente: string): number {
  let hash = 2_166_136_261;
  for (let i = 0; i < semente.length; i += 1) {
    hash ^= semente.charCodeAt(i);
    hash = Math.imul(hash, 16_777_619) >>> 0;
  }
  return hash;
}

/**
 * Sorteia o braco de `userId` no experimento `chave`. `null` sem usuario, sem
 * variantes ou com `userId` vazio — nunca inventa grupo para quem nao entrou.
 */
export function atribuirExperimento(
  chave: string,
  variantes: readonly string[],
  userId: string | null | undefined,
): AtribuicaoDeExperimento | null {
  if (!userId || variantes.length === 0) return null;
  const indice = hashDaAtribuicao(`${userId}:${chave}`) % variantes.length;
  const variante = variantes[indice];
  return { chave, indice, variante, marca: `${chave}=${variante}` };
}

/** `via` do evento: o como + o braco (`back-button|back-button-label=icone`). */
export function viaComAtribuicao(viaBase: string, atribuicao: AtribuicaoDeExperimento | null): string {
  return atribuicao ? `${viaBase}|${atribuicao.marca}` : viaBase;
}

/** Texto legivel do braco para o campo `variante` (`back-button-label: icone + texto`). */
export function rotuloDoBraco(atribuicao: AtribuicaoDeExperimento): string {
  return `${atribuicao.chave}: ${atribuicao.variante.replace(/\s*\+\s*/g, ' + ')}`;
}
