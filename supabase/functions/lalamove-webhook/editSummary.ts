/**
 * M7 (etapa 107): resumo legivel do que mudou no pedido editado.
 *
 * O payload do `ORDER_EDITED` traz as paradas e o `priceBreakdown` como ficaram
 * depois; o "antes" esta em `lalamove_stops` (endereco/contato por indice) e no
 * `total_cost` do pedido. O resumo vai dentro de um SMS de 160 caracteres, entao
 * e curto de proposito: no maximo dois itens e "e mais N".
 *
 * Devolve `null` quando nao ha nada que valha avisar — aviso com
 * `{{change_summary}}` no lugar do texto e pior que silencio.
 */

export interface StoredStop {
  stop_index: number;
  address?: string | null;
  contact_name?: string | null;
  contact_phone?: string | null;
}

export interface StopPatch {
  stopIndex: number;
  address?: string;
  contact_name?: string;
  contact_phone?: string;
}

export interface OrderEditDiff {
  summary: string | null;
  /** Campos que o payload atualizou, para o "antes" nao ficar velho. */
  patches: StopPatch[];
  /** Novo `scheduleAt` valido, quando o horario agendado mudou (ISO). */
  scheduledAt?: string;
}

interface StopPayload {
  address?: unknown;
  name?: unknown;
  phone?: unknown;
}

const MAX_ITEMS = 2;

function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function same(a: string | null, b: string | null): boolean {
  return (a ?? "").toLowerCase() === (b ?? "").toLowerCase();
}

function brl(value: number): string {
  return `R$ ${value.toFixed(2).replace(".", ",")}`;
}

function horarioBrasilia(iso: string): string | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const fmt = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  return fmt.format(d).replace(",", "");
}

function mesmoInstante(a: string, b: string): boolean {
  const ta = new Date(a).getTime();
  const tb = new Date(b).getTime();
  if (Number.isNaN(ta) || Number.isNaN(tb)) return a === b;
  return ta === tb;
}

/**
 * Compara o payload com o que esta gravado e devolve resumo + patches.
 * `previousTotal` e o `total_cost` anterior, quando conhecido.
 */
export function diffOrderEdit(
  data: Record<string, unknown>,
  previous: StoredStop[] = [],
  previousTotal?: number | null,
  previousScheduledAt?: string | null,
): OrderEditDiff {
  const parts: string[] = [];
  const patches: StopPatch[] = [];

  const byIndex = new Map<number, StoredStop>();
  for (const stop of previous) byIndex.set(stop.stop_index, stop);

  const stops = Array.isArray(data.stops) ? data.stops as StopPayload[] : [];

  stops.forEach((stop, index) => {
    const label = `parada ${index + 1}`;
    const before = byIndex.get(index);
    const address = text(stop.address);
    const name = text(stop.name);
    const phone = text(stop.phone);

    if (!before) {
      // Parada nova: nao existe "antes" para comparar — e o motorista precisa saber.
      parts.push(`${label} entrou`);
      if (address) patches.push({ stopIndex: index, address });
      if (name) patches.push({ stopIndex: index, contact_name: name });
      if (phone) patches.push({ stopIndex: index, contact_phone: phone });
      return;
    }

    const patch: StopPatch = { stopIndex: index };
    const addressChanged = address !== null && !same(address, text(before.address));
    const contactChanged =
      (name !== null && !same(name, text(before.contact_name))) ||
      (phone !== null && !same(phone, text(before.contact_phone)));
    if (addressChanged) patch.address = address!;
    if (name !== null && !same(name, text(before.contact_name))) patch.contact_name = name;
    if (phone !== null && !same(phone, text(before.contact_phone))) patch.contact_phone = phone;
    // Um item por parada: endereco e contato juntos nao cabem no SMS de 160.
    if (addressChanged && contactChanged) parts.push(`endereco e contato da ${label} mudaram`);
    else if (addressChanged) parts.push(`endereco da ${label} mudou`);
    else if (contactChanged) parts.push(`contato da ${label} mudou`);
    if (Object.keys(patch).length > 1) patches.push(patch);
  });

  // Parada que existia e sumiu do payload tambem e mudanca visivel. Payload sem
  // `stops` nao diz nada sobre paradas: nao e remocao.
  if (Array.isArray(data.stops)) {
    for (const stop of previous) {
      if (stop.stop_index >= stops.length && stop.stop_index >= 0) {
        parts.push(`parada ${stop.stop_index + 1} saiu`);
      }
    }
  }

  // M7 (etapa 107): mudanca de horario agendado tambem e aviso ao motorista.
  const scheduleRaw = data.scheduleAt ?? data.scheduled_at;
  let scheduledAt: string | undefined;
  if (typeof scheduleRaw === "string" && scheduleRaw.trim()) {
    const novo = scheduleRaw.trim();
    const antes = typeof previousScheduledAt === "string" && previousScheduledAt.trim()
      ? previousScheduledAt.trim()
      : null;
    if (!antes || !mesmoInstante(novo, antes)) {
      const legivel = horarioBrasilia(novo);
      if (legivel) {
        parts.push(`horario agora ${legivel}`);
        scheduledAt = novo;
      }
    }
  }

  const breakdown = data.priceBreakdown as Record<string, unknown> | undefined;
  const totalRaw = breakdown?.total;
  if (totalRaw !== undefined && totalRaw !== null && !Number.isNaN(Number(totalRaw))) {
    const total = Number(totalRaw);
    if (previousTotal === undefined || previousTotal === null || Math.abs(total - previousTotal) > 0.005) {
      parts.push(`valor agora ${brl(total)}`);
    }
  }

  if (parts.length === 0) return { summary: null, patches };

  const shown = parts.slice(0, MAX_ITEMS);
  const rest = parts.length - shown.length;
  const tail = rest > 0 ? ` e mais ${rest}` : "";
  const summary = `${shown.join(", ")}${tail}.`;
  // Capitaliza a primeira letra: o resumo entra no meio de uma frase do template.
  return {
    summary: summary.charAt(0).toUpperCase() + summary.slice(1),
    patches,
    ...(scheduledAt ? { scheduledAt } : {}),
  };
}