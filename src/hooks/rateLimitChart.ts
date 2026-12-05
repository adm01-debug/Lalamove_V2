import { subHours } from 'date-fns';

/**
 * Etapa 252 (M-128): o grafico "Ultimas 24 horas" era `slice(0, 24)` — os 24
 * registros mais recentes, que podem cobrir minutos ou semanas — e lia
 * `request_count` enquanto os KPIs liam linhas. Duas definicoes de "request" na
 * mesma tela.
 *
 * Aqui todo numero de requisicao vem de `request_count` (cada linha pode agregar
 * varias) e o recorte e por tempo: buckets horarios das ultimas 24 horas, no fuso
 * de Sao Paulo, com hora vazia preenchida com zero.
 */

export const JANELA_HORAS = 24;
const FUSO = 'America/Sao_Paulo';

export interface RateLimitBucket {
  /** Rótulo do eixo: "dd/MM HH:00", hora de São Paulo. */
  label: string;
  /** Início do bucket (ISO), para ordenação e tooltip. */
  inicio: string;
  requests: number;
  blocked: number;
}

type LinhaRateLimit = {
  created_at: string;
  request_count?: number | null;
  blocked?: boolean | null;
};

/** Soma `request_count` tratando nulo/negativo como 1 (piso do schema). */
export function requestsDaLinha(linha: LinhaRateLimit): number {
  const valor = linha.request_count;
  return typeof valor === 'number' && Number.isFinite(valor) && valor > 0 ? valor : 1;
}

function horaLocal(date: Date): { chave: string; label: string } {
  const partes = new Intl.DateTimeFormat('pt-BR', {
    timeZone: FUSO,
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const pega = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? '';
  const chave = `${pega('day')}/${pega('month')} ${pega('hour')}:00`;
  return { chave, label: chave };
}

export function bucketsPorHora(
  linhas: LinhaRateLimit[],
  agora: Date = new Date(),
  horas: number = JANELA_HORAS,
): RateLimitBucket[] {
  const ref = new Date(agora.getTime());
  ref.setMinutes(0, 0, 0);
  const inicioJanela = subHours(ref, horas - 1).getTime();

  const ordem: string[] = [];
  const mapa = new Map<string, RateLimitBucket>();
  for (let i = horas - 1; i >= 0; i--) {
    const instante = subHours(ref, i);
    const { chave, label } = horaLocal(instante);
    if (!mapa.has(chave)) {
      mapa.set(chave, { label, inicio: instante.toISOString(), requests: 0, blocked: 0 });
      ordem.push(chave);
    }
  }

  for (const linha of linhas) {
    const t = new Date(linha.created_at).getTime();
    if (!Number.isFinite(t) || t < inicioJanela) continue;
    const bucket = mapa.get(horaLocal(new Date(t)).chave);
    if (!bucket) continue;
    bucket.requests += requestsDaLinha(linha);
    if (linha.blocked) bucket.blocked += requestsDaLinha(linha);
  }

  return ordem.map((chave) => mapa.get(chave)!);
}
