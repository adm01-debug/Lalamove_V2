import { z } from "zod";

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

/** Destino de cada letra depois de `G`, usado pelo handler do `AppLayout`. */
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
} as const satisfies Record<string, { path: string; label: string }>;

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

  { id: "navegar-entre-elementos", keys: ["Tab"], description: "Navegar entre elementos", category: "Acessibilidade" },
  { id: "ativar-elemento", keys: ["Enter"], description: "Ativar o elemento focado", category: "Acessibilidade" },
  { id: "ativar-botao", keys: ["Space"], description: "Ativar o botão focado", category: "Acessibilidade" },
];

const entradaSchema = z.object({
  id: z.string().min(1),
  keys: z.array(z.string().min(1)).min(1),
  description: z.string().min(1),
  category: z.enum(CATEGORIAS),
});

/** Lista o que esta errado no registro (vazio = registro valido). */
export function validarAtalhos(entries: readonly ShortcutEntry[] = SHORTCUTS): string[] {
  const problemas: string[] = [];
  const ids = new Set<string>();
  const combos = new Map<string, string>();

  for (const entry of entries) {
    const parsed = entradaSchema.safeParse(entry);
    if (!parsed.success) {
      problemas.push(`${entry.id}: ${parsed.error.issues.map((i) => i.message).join(", ")}`);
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