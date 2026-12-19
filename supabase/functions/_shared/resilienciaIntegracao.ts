/**
 * Item 191: resiliencia de integracoes externas (Lalamove, Zapp).
 *
 * Duas protecoes independentes:
 * - kill-switch por feature flag (`feature_flags.is_enabled=false` desliga a
 *   integracao sem deploy); linha ausente ou erro de leitura mantem ligada,
 *   porque a flag e uma parada de emergencia, nao um requisito de boot.
 * - disjuntor (circuit breaker) por integracao: depois de N falhas seguidas
 *   de indisponibilidade (5xx, 429 ou erro de rede), as chamadas param por um
 *   cooldown em vez de continuar batendo no provedor caido. Passado o
 *   cooldown, uma chamada de teste (meia-abertura) decide se fecha ou reabre.
 */

export const FLAGS_INTEGRACAO = {
  lalamove: "integracao_lalamove_ativa",
  zapp: "integracao_zapp_ativa",
} as const;

export type NomeIntegracao = keyof typeof FLAGS_INTEGRACAO;

export interface LeitorFlag {
  from(table: string): {
    select(columns: string): {
      eq(column: string, value: string): {
        maybeSingle(): PromiseLike<
          { data: { is_enabled?: boolean | null } | null; error: unknown }
        >;
      };
    };
  };
}

/** Linha ausente ou erro de leitura: integracao ligada (fail-open da parada). */
export function flagPermiteIntegracao(
  data: { is_enabled?: boolean | null } | null,
  error: unknown,
): boolean {
  if (error || !data) return true;
  return data.is_enabled !== false;
}

export async function integracaoAtiva(
  leitor: LeitorFlag,
  nomeFlag: string,
): Promise<boolean> {
  try {
    const { data, error } = await leitor
      .from("feature_flags")
      .select("is_enabled")
      .eq("name", nomeFlag)
      .maybeSingle();
    return flagPermiteIntegracao(data, error);
  } catch {
    return true;
  }
}

/** Status que contam como indisponibilidade do provedor (0 = rede/timeout). */
export function statusDeQueda(status: number): boolean {
  return status === 0 || status === 429 || status >= 500;
}

export type EstadoCircuito = "fechado" | "aberto" | "meia_abertura";

export interface DecisaoCircuito {
  permitido: boolean;
  estado: EstadoCircuito;
  esperaMs: number;
}

export interface OpcoesCircuito {
  nome: string;
  limiteFalhas?: number;
  cooldownMs?: number;
  agora?: () => number;
}

export class CircuitoIntegracao {
  readonly nome: string;
  private readonly limite: number;
  private readonly cooldownMs: number;
  private readonly agora: () => number;
  private falhasConsecutivas = 0;
  private abertoAte: number | null = null;

  constructor(opcoes: OpcoesCircuito) {
    this.nome = opcoes.nome;
    this.limite = Math.max(1, opcoes.limiteFalhas ?? 5);
    this.cooldownMs = Math.max(1, opcoes.cooldownMs ?? 30_000);
    this.agora = opcoes.agora ?? (() => Date.now());
  }

  decisao(): DecisaoCircuito {
    if (this.abertoAte === null) {
      return { permitido: true, estado: "fechado", esperaMs: 0 };
    }
    const restante = this.abertoAte - this.agora();
    if (restante > 0) {
      return { permitido: false, estado: "aberto", esperaMs: restante };
    }
    return { permitido: true, estado: "meia_abertura", esperaMs: 0 };
  }

  registrarSucesso(): void {
    this.falhasConsecutivas = 0;
    this.abertoAte = null;
  }

  registrarFalha(status = 0): { abertoAgora: boolean } {
    if (!statusDeQueda(status)) return { abertoAgora: false };
    const agora = this.agora();
    if (this.abertoAte !== null) {
      const jaAberto = this.abertoAte > agora;
      this.abertoAte = agora + this.cooldownMs;
      this.falhasConsecutivas = 0;
      return { abertoAgora: !jaAberto };
    }
    this.falhasConsecutivas += 1;
    if (this.falhasConsecutivas >= this.limite) {
      this.abertoAte = agora + this.cooldownMs;
      this.falhasConsecutivas = 0;
      return { abertoAgora: true };
    }
    return { abertoAgora: false };
  }

  reset(): void {
    this.falhasConsecutivas = 0;
    this.abertoAte = null;
  }

  get falhas(): number {
    return this.falhasConsecutivas;
  }
}
