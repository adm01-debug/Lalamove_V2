/**
 * Canal "Colaborador (DP)" dos alertas.
 *
 * Regra do dono (14/12/2026): aviso a colaborador da Promo Brindes sai no
 * contato individual do WhatsApp do Zapp Web V2, nunca mais por tarefa no
 * Bitrix24. A migration 20261229000000 criou `alert_configurations.
 * notify_zapp_message` e `zapp_recipients`, e `get_pending_escalations()` ja
 * reconhece o canal — faltava o codigo que le esses campos.
 *
 * `zapp_recipients` aceita:
 *   - telefone com DDI  -> vai direto para o contato do WhatsApp do Zapp;
 *   - e-mail            -> o telefone vem do espelho do DP (`ext_colaboradores`,
 *                          alimentado pelo `dp-sync`) e o e-mail viaja junto
 *                          para a porta do Zapp resolver o cadastro;
 *   - JID `@g.us`       -> grupo de trabalho, enviado pelo canal de grupos.
 * Quem nao casa com nada vira `recipient_unmapped` no ledger do alerta.
 */
import { isWhatsAppGroupJid, normalizePhone } from "../phone.ts";

export interface ColaboradorDp {
  nome: string | null;
  email: string | null;
  telefone: string | null;
  celular: string | null;
}

export type DestinoColaboradorDp =
  | { tipo: "grupo"; grupo: string }
  | {
    tipo: "telefone";
    telefone: string;
    email: string | null;
    nome: string | null;
  };

export interface PlanoColaboradoresDp {
  destinos: DestinoColaboradorDp[];
  /** Valores de `zapp_recipients` sem para onde ir (telefone invalido ou e-mail fora do espelho). */
  semDestino: string[];
}

/** E-mail em minusculo e sem espaco; `null` para o que nao e e-mail. */
export function chaveEmail(valor: unknown): string | null {
  if (typeof valor !== "string") return null;
  const limpo = valor.trim().toLowerCase();
  if (!limpo.includes("@") || isWhatsAppGroupJid(limpo)) return null;
  return limpo;
}

/**
 * Le o espelho do DP pelos e-mails informados. Erro de banco devolve mapa
 * vazio: o alerta registra "sem telefone" em vez de estourar o despacho.
 */
export async function buscarColaboradoresDp(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  emails: string[],
): Promise<Map<string, ColaboradorDp>> {
  const alvos = [...new Set(emails.map(chaveEmail).filter((e): e is string => !!e))];
  const espelho = new Map<string, ColaboradorDp>();
  if (alvos.length === 0) return espelho;
  const { data, error } = await supabase
    .from("ext_colaboradores")
    .select("nome,email,telefone,celular")
    .in("email", alvos);
  if (error || !Array.isArray(data)) return espelho;
  for (const linha of data as ColaboradorDp[]) {
    const chave = chaveEmail(linha.email);
    if (chave) espelho.set(chave, linha);
  }
  return espelho;
}

/** Transforma a lista do operador em destinos. Funcao pura: recebe o espelho ja carregado. */
export function planejarDestinosColaborador(
  lista: unknown,
  espelho: Map<string, ColaboradorDp>,
): PlanoColaboradoresDp {
  const destinos: DestinoColaboradorDp[] = [];
  const semDestino: string[] = [];
  const vistos = new Set<string>();
  const itens = Array.isArray(lista) ? lista : [];
  for (const bruto of itens) {
    if (typeof bruto !== "string") continue;
    const item = bruto.trim();
    if (!item) continue;
    if (isWhatsAppGroupJid(item)) {
      const jid = item.toLowerCase();
      if (vistos.has(jid)) continue;
      vistos.add(jid);
      destinos.push({ tipo: "grupo", grupo: jid });
      continue;
    }
    const email = chaveEmail(item);
    if (email) {
      const colaborador = espelho.get(email);
      // Celular primeiro, fixo depois: o aviso por WhatsApp so chega no movel.
      const telefone = colaborador
        ? normalizePhone(colaborador.celular) ?? normalizePhone(colaborador.telefone)
        : null;
      if (!telefone) {
        semDestino.push(email);
        continue;
      }
      if (vistos.has(telefone)) continue;
      vistos.add(telefone);
      destinos.push({
        tipo: "telefone",
        telefone,
        email,
        nome: colaborador?.nome ?? null,
      });
      continue;
    }
    const telefone = normalizePhone(item);
    if (!telefone) {
      semDestino.push(item);
      continue;
    }
    if (vistos.has(telefone)) continue;
    vistos.add(telefone);
    destinos.push({ tipo: "telefone", telefone, email: null, nome: null });
  }
  return { destinos, semDestino };
}

/** Carrega o espelho so dos e-mails que aparecem na lista e monta o plano. */
export async function resolverDestinosColaborador(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  lista: unknown,
): Promise<PlanoColaboradoresDp> {
  const itens = Array.isArray(lista) ? lista : [];
  const emails = itens.map(chaveEmail).filter((e): e is string => !!e);
  const espelho = await buscarColaboradoresDp(supabase, emails);
  return planejarDestinosColaborador(lista, espelho);
}
