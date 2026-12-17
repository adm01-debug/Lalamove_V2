import { describe, expect, it } from "vitest";

import {
  NAVEGACAO_POR_LETRA,
  SHORTCUTS,
  SHORTCUT_CATEGORY_ORDER,
  validarAtalhos,
  type ShortcutEntry,
} from "../shortcuts";

// Etapa 133: registro unico. A guarda falha se alguem registrar o mesmo atalho
// duas vezes — era o que acontecia com `Ctrl+K` (a ajuda listava, o handler nao
// tratava) e com `?` (dois componentes abriam a ajuda ao mesmo tempo).
describe("registro de atalhos (etapa 133)", () => {
  it("o registro de producao esta valido", () => {
    expect(validarAtalhos()).toEqual([]);
  });

  it("detecta a mesma combinacao registrada duas vezes", () => {
    const duplicado: ShortcutEntry[] = [
      { id: "abrir-busca", keys: ["Ctrl+K"], description: "Abrir busca", category: "Ações" },
      { id: "busca-global", keys: ["Ctrl+K"], description: "Busca global", category: "Ações" },
    ];

    const problemas = validarAtalhos(duplicado);
    expect(problemas.length).toBe(1);
    expect(problemas[0]).toContain("Ctrl+K");
  });

  it("detecta o mesmo id registrado duas vezes", () => {
    const duplicado: ShortcutEntry[] = [
      { id: "ajuda", keys: ["?"], description: "Abrir ajuda", category: "Ações" },
      { id: "ajuda", keys: ["F1"], description: "Abrir ajuda", category: "Ações" },
    ];

    expect(validarAtalhos(duplicado)).toEqual(["atalho duplicado por id: ajuda"]);
  });

  it("ignora caixa e espaco ao comparar combinacoes", () => {
    const duplicado: ShortcutEntry[] = [
      { id: "a", keys: ["Ctrl+K"], description: "A", category: "Ações" },
      { id: "b", keys: ["ctrl + k"], description: "B", category: "Ações" },
    ];

    expect(validarAtalhos(duplicado).length).toBe(1);
  });

  it("repudia entrada sem descricao ou com categoria fora da lista", () => {
    const invalido = [
      { id: "x", keys: ["F2"], description: "", category: "Ações" },
      { id: "y", keys: ["F3"], description: "Y", category: "Outra" },
    ] as unknown as ShortcutEntry[];

    const problemas = validarAtalhos(invalido);
    expect(problemas.length).toBe(2);
    expect(problemas[0].startsWith("x:")).toBe(true);
    expect(problemas[1].startsWith("y:")).toBe(true);
  });

  it("cada letra da navegacao G+letra aparece na documentacao e no handler", () => {
    const letras = Object.keys(NAVEGACAO_POR_LETRA);
    expect(letras.length).toBe(9);

    for (const letra of letras) {
      const entrada = SHORTCUTS.find((atalho) => atalho.id === `goto-${letra}`);
      expect(entrada).toBeTruthy();
      expect(entrada?.description).toBe(`Ir para ${NAVEGACAO_POR_LETRA[letra as keyof typeof NAVEGACAO_POR_LETRA].label}`);
    }
  });

  it("toda categoria usada esta na ordem de exibicao", () => {
    for (const atalho of SHORTCUTS) {
      expect(SHORTCUT_CATEGORY_ORDER).toContain(atalho.category);
    }
  });
});
// A-FE-03: atalho G+letra respeita o papel da rota
import { destinoDoAtalho } from '../shortcuts';

describe('destinoDoAtalho', () => {
  it('leva o operador para rotas que ele alcanca', () => {
    expect(destinoDoAtalho('o', 'operator')).toBe('/orders');
    expect(destinoDoAtalho('r', 'operator')).toBe('/reports');
  });

  it('barra o viewer em /settings, que exige manager', () => {
    expect(destinoDoAtalho('s', 'viewer')).toBeNull();
    expect(destinoDoAtalho('s', 'operator')).toBeNull();
  });

  it('libera /settings para manager e admin', () => {
    expect(destinoDoAtalho('s', 'manager')).toBe('/settings');
    expect(destinoDoAtalho('s', 'admin')).toBe('/settings');
  });

  it('aceita maiuscula, como a tecla chega do teclado', () => {
    expect(destinoDoAtalho('S', 'admin')).toBe('/settings');
  });

  it('devolve null para letra sem destino', () => {
    expect(destinoDoAtalho('z', 'admin')).toBeNull();
  });
});
