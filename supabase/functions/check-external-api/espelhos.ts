// Sonda dos espelhos do Singu (substitui o ping no webhook do Bitrix24 no
// painel de saude). As mesmas tabelas que a edge `external-companies` le.
export interface ResultadoEspelho {
  nome: string;
  count: number;
  erro: string | null;
}

export interface SondaEspelhos {
  status: "ok" | "degraded" | "down";
  message: string;
}

export function classificarEspelhos(resultados: ResultadoEspelho[]): SondaEspelhos {
  if (resultados.length === 0) {
    return { status: "down", message: "Nenhum espelho consultado" };
  }
  const indisponiveis = resultados.filter((r) => r.erro);
  if (indisponiveis.length === resultados.length) {
    return {
      status: "down",
      message: `Espelhos indisponíveis: ${indisponiveis.map((r) => r.nome).join(", ")}`,
    };
  }
  if (indisponiveis.length > 0) {
    return {
      status: "degraded",
      message: `${indisponiveis.length} de ${resultados.length} espelhos indisponíveis: ${indisponiveis.map((r) => r.nome).join(", ")}`,
    };
  }
  const total = resultados.reduce((soma, r) => soma + r.count, 0);
  if (total === 0) {
    return { status: "degraded", message: "Espelhos vazios — sincronização do Singu não populou" };
  }
  return {
    status: "ok",
    message: `Espelho Singu: ${resultados.map((r) => `${r.count} ${r.nome}`).join(" · ")}`,
  };
}
