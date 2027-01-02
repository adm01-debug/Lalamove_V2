import { meetsRole } from "./roles";
import { papelRequerido } from "@/routes/route-config";

/**
 * Etapa 133 do PLANO_FRONTEND_190_ETAPAS: registro unico dos atalhos de teclado.
 * A ajuda (`KeyboardShortcutsHelp`, `KeyboardShortcutsModal`) e a navegacao por
 * `G + letra` do `AppLayout` leem daqui. Antes cada componente tinha a propria
 * lista e as tres divergiam (a ajuda listava `Ctrl+K`, o handler nao tratava).
 */

const CATEGORIAS = ["Navegação", "Ações", "Aprovações", "Tabela", "Acessibilidade"] as const;

export type ShortcutCategory = (typeof CATEGORIAS)[number];

export interface ShortcutEntry {
  id: string;
  /** Uma ou mais formas de disparar o mesmo atalho (a ajuda mostra `ou` entre elas). */
  keys: string[];
  description: string;
  category: ShortcutCategory;
}

export const SHORTCUT_CATEGORY_ORDER: readonly ShortcutCategory[] = CATEGORIAS;

export type DestinoDeNavegacao = {
  path: string;
  label: string;
};

/**
 * Destino de cada letra depois de `G`, usado pelo handler do `AppLayout`.
 * O papel de cada destino vem da propria rota (`papelRequerido`).
 */
export const NAVEGACAO_POR_LETRA = {
  d: { path: "/", label: "Dashboard" },
  o: { path: "/orders", label: "Pedidos" },
  m: { path: "/drivers", label: "Motoristas" },
  a: { path: "/approvals", label: "Aprovações" },
  l: { path: "/alerts", label: "Alertas" },
  p: { path: "/map", label: "Mapa ao vivo" },
  r: { path: "/reports", label: "Relatórios" },
  i: { path: "/incidents", label: "Incidentes" },
  s: { path: "/settings", label: "Configurações" },
} as const satisfies Record<"d" | "o" | "m" | "a" | "l" | "p" | "r" | "i" | "s", DestinoDeNavegacao>;

export type NavegacaoLetra = keyof typeof NAVEGACAO_POR_LETRA;

const ATALHOS_NAVEGACAO: ShortcutEntry[] = Object.entries(NAVEGACAO_POR_LETRA).map(
  ([letra, destino]) => ({
    id: `goto-${letra}`,
    keys: ["G", letra.toUpperCase()],
    description: `Ir para ${destino.label}`,
    category: "Navegação" as const,
  }),
);

export const SHORTCUTS: readonly ShortcutEntry[] = [
  ...ATALHOS_NAVEGACAO,

  { id: "acoes-rapidas", keys: ["Ctrl+Space"], description: "Abrir/fechar menu de ações rápidas", category: "Ações" },
  { id: "escolher-acao", keys: ["1 a 5"], description: "Escolher a ação do menu aberto", category: "Ações" },
  { id: "mostrar-atalhos", keys: ["?"], description: "Abrir esta ajuda de atalhos", category: "Ações" },
  { id: "fechar", keys: ["Esc"], description: "Fechar menu ou modal", category: "Ações" },
  // Item 607 (UX-031): tratado no `AppLayout` via `ehAtalhoDeVoltar`.
  { id: "voltar-tela", keys: ["Alt+←", "⌘+←"], description: "Voltar para a tela anterior", category: "Navegação" },

  // UX-133: estes quatro estavam prometidos na ajuda e nao existiam no codigo.
  // Quem os trata e `ApprovalsPage` (`decidirAtalhoFila`), na aba de pendentes.
  { id: "fila-aprovar", keys: ["A"], description: "Aprovar o item em foco na fila", category: "Aprovações" },
  { id: "fila-rejeitar", keys: ["X"], description: "Rejeitar o item em foco na fila", category: "Aprovações" },
  { id: "fila-proximo", keys: ["J"], description: "Descer o foco para o proximo item da fila", category: "Aprovações" },
  { id: "fila-anterior", keys: ["K"], description: "Subir o foco para o item anterior da fila", category: "Aprovações" },

  { id: "navegar-entre-elementos", keys: ["Tab"], description: "Navegar entre elementos", category: "Acessibilidade" },
  { id: "ativar-elemento", keys: ["Enter"], description: "Ativar o elemento focado", category: "Acessibilidade" },
  { id: "ativar-botao", keys: ["Space"], description: "Ativar o botão focado", category: "Acessibilidade" },
];

const CATEGORIAS_VALIDAS = new Set<string>(CATEGORIAS);

/** O que esta errado numa entrada isolada (vazio = entrada valida). */
function problemasDaEntrada(entry: ShortcutEntry): string[] {
  const problemas: string[] = [];
  if (!entry.id) problemas.push("id vazio");
  if (!Array.isArray(entry.keys) || entry.keys.length === 0) problemas.push("sem tecla");
  else if (entry.keys.some((tecla) => !tecla)) problemas.push("tecla vazia");
  if (!entry.description) problemas.push("sem descricao");
  if (!CATEGORIAS_VALIDAS.has(entry.category)) problemas.push(`categoria invalida: ${entry.category}`);
  return problemas;
}

/** Lista o que esta errado no registro (vazio = registro valido). */
export function validarAtalhos(entries: readonly ShortcutEntry[] = SHORTCUTS): string[] {
  const problemas: string[] = [];
  const ids = new Set<string>();
  const combos = new Map<string, string>();

  for (const entry of entries) {
    const faltas = problemasDaEntrada(entry);
    if (faltas.length > 0) {
      problemas.push(`${entry.id}: ${faltas.join(", ")}`);
      continue;
    }
    if (ids.has(entry.id)) problemas.push(`atalho duplicado por id: ${entry.id}`);
    ids.add(entry.id);

    // `keys` e a sequencia do atalho: `["G","D"]` e o chord G+D e `["Ctrl+K"]`
    // e a combinacao Ctrl+K. Compara sem caixa, espaco e ordem das teclas.
    const chave = entry.keys
      .join("+")
      .toLowerCase()
      .split("+")
      .map((parte) => parte.replace(/\s+/g, ""))
      .filter(Boolean)
      .sort()
      .join("+");
    const dono = combos.get(chave);
    if (dono) {
      const combo = entry.keys.join("+");
      problemas.push(`combinação ${combo} registrada duas vezes: ${dono} e ${entry.id}`);
    } else {
      combos.set(chave, entry.id);
    }
  }
  return problemas;
}

/**
 * A-FE-03: caminho da tecla depois de `G`, ou `null` quando o papel do usuario
 * nao alcanca a rota. Funcao pura para poder testar sem montar o layout.
 */
export function destinoDoAtalho(
  letra: string,
  papelDoUsuario: string | null | undefined,
): string | null {
  const destino = (NAVEGACAO_POR_LETRA as Record<string, DestinoDeNavegacao>)[letra.toLowerCase()];
  if (!destino) return null;
  return alcancaDestino(destino.path, papelDoUsuario) ? destino.path : null;
}

/** E012: o papel alcanca a rota? Rota de viewer vale para qualquer sessao. */
export function alcancaDestino(path: string, papelDoUsuario: string | null | undefined): boolean {
  const papel = papelRequerido(path);
  return papel === "viewer" || meetsRole(papelDoUsuario, papel);
}

/** Rotulo do atalho que o teclado realmente executa para a rota, se houver. */
export function atalhoDoDestino(path: string): string | undefined {
  const letra = Object.entries(NAVEGACAO_POR_LETRA).find(([, destino]) => destino.path === path)?.[0];
  return letra ? `G ${letra.toUpperCase()}` : undefined;
}
