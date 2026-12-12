/**
 * Etapa 113: o que fazer com a resposta quando o template perguntou por numero.
 *
 * O motorista responde "1" ou "2", nao "coletado" nem "problema". Sem o mapa do
 * evento que originou a mensagem, um digito solto nao casa com nenhuma palavra-
 * chave e a resposta vira texto livre para um humano ler — foi exatamente o que
 * acontecia com o M4.
 *
 * O `id` de cada opcao aqui e a frase canonica: depois de acertar o digito, a
 * frase volta para o mesmo classificador de texto, entao a regra de negocio
 * (intencao -> efeito) continua num lugar so.
 */

import {
  classifyInbound,
  type InboundChoice,
  type InboundResult,
} from "./inbound.ts";

/**
 * Opcoes numeradas por evento, espelhando o texto do template ativo no banco.
 * Evento sem mapa = resposta tratada por palavra-chave/ texto livre.
 */
/** M10 — checagem de atraso, parada e desvio (etapas 110 e 113). */
const M10_CHOICES: InboundChoice[] = [
  { id: "a caminho", digit: "1" },
  { id: "problema no veiculo", digit: "2" },
  { id: "problema no endereco", digit: "3" },
];

export const EVENT_CHOICES: Record<string, InboundChoice[]> = {
  // M4: "1 = coletado / 2 = problema"
  DRIVER_ARRIVED_PICKUP: [
    { id: "coletado", digit: "1" },
    { id: "problema", digit: "2" },
  ],
  // M2: "1 = sim / 2 = problema"
  DRIVER_CONFIRMATION_DUE: [
    { id: "sim", digit: "1" },
    { id: "problema", digit: "2" },
  ],
  // M10: "1 = transito / 2 = problema no veiculo / 3 = endereco errado".
  // Etapa 110: parada longa e desvio usam a mesma pergunta, entao o mesmo mapa.
  ETA_DELAY: M10_CHOICES,
  DRIVER_STOPPED: M10_CHOICES,
  ROUTE_DEVIATION: M10_CHOICES,
  // M11 e M7: "Responda 1 para confirmar"
  ORDER_SCHEDULED_REMINDER: [{ id: "sim", digit: "1" }],
  ORDER_EDITED: [{ id: "sim", digit: "1" }],
};

/** Etapa 110: eventos do M10 (atraso, parada longa, desvio) — mesma pergunta. */
export function isM10Event(event: string | null | undefined): boolean {
  return event === "ETA_DELAY" || event === "DRIVER_STOPPED" ||
    event === "ROUTE_DEVIATION";
}

/** Opcoes do evento; vazio quando o evento nao pergunta numero. */
export function choicesForEvent(event: string | null | undefined): InboundChoice[] {
  if (!event) return [];
  return EVENT_CHOICES[event] ?? [];
}

/**
 * Classifica a resposta no contexto do evento. `fallback` sao opcoes vindas do
 * proprio envio (etapa 44), usadas quando o catalogo nao cobre o evento.
 */
export function classifyReply(
  event: string | null | undefined,
  raw: string,
  fallback: InboundChoice[] = [],
): InboundResult {
  const choices = choicesForEvent(event);
  const first = classifyInbound(raw ?? "", choices.length ? choices : fallback);
  if (first.kind !== "choice") return first;
  // O digito ja disse a que veio: a frase canonica da opcao segue pelo caminho
  // de palavra-chave para virar intencao (collected, problem, confirm...).
  const mapped = classifyInbound(first.optionId);
  if (mapped.kind !== "intent") return mapped;
  // O texto do motorista continua valendo junto: "2 bati o pneu" e problema e
  // e avaria, e e o tipo de incidente que decide quem olha primeiro.
  return { ...mapped, text: `${mapped.text} ${first.text}`.trim() };
}