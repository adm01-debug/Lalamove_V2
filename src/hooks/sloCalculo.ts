// Cálculo puro do SLO — separado do hook para poder ser testado com as
// populações reais (a disponibilidade chegava a ficar negativa).

export interface FontesDeFalha {
  databaseErrors: number;
  webhookErrors: number;
  /** Repetições acumuladas de erros de runtime: exibidas, nunca contadas como requisição. */
  frontendErrors: number;
}

export interface ResultadoDisponibilidade {
  totalRequests: number;
  /** Falhas que têm requisição correspondente: banco/telemetria e webhooks. */
  totalFailures: number;
  availability: number;
  failureRate: number;
  frontendErrors: number;
}

export const limitarPercentual = (valor: number) => Math.min(100, Math.max(0, valor));

export const calcularTaxaFalha = (requests: number, failures: number) =>
  requests > 0 ? limitarPercentual((failures / requests) * 100) : 0;

/**
 * `runtime_error_logs.occurrence_count` agrega repetições do mesmo erro ao longo
 * do tempo, não é evento de requisição: somá-lo ao numerador derrubava a
 * disponibilidade abaixo de 0% e elevava a taxa de falha acima de 100%.
 * Ele fica apenas em `frontendErrors`, exibido em "Fontes de falha".
 */
export const calcularDisponibilidade = ({
  requests,
  databaseErrors,
  webhookErrors,
  frontendErrors,
}: {
  requests: number;
} & FontesDeFalha): ResultadoDisponibilidade => {
  const totalFailures = Math.min(requests, databaseErrors + webhookErrors);
  const availability = requests > 0 ? limitarPercentual(((requests - totalFailures) / requests) * 100) : 100;
  return {
    totalRequests: requests,
    totalFailures,
    availability,
    failureRate: requests > 0 ? limitarPercentual((totalFailures / requests) * 100) : 0,
    frontendErrors,
  };
};