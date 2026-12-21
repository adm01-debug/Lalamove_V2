import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Etapa 126: o teclado precisa conseguir pular o menu e cair no conteudo, e cada
 * regiao de navegacao precisa de nome acessivel (senao o leitor de tela anuncia
 * tres "navegacao" sem distinguir qual e qual).
 */
const ROOT = join(process.cwd(), "src");
const ler = (caminho: string) => readFileSync(join(ROOT, caminho), "utf8");

describe("skip-link e landmarks (etapa 126)", () => {
  it("existe skip-link apontando para o conteudo principal", () => {
    const fonte = ler("hooks/useAccessibility.tsx");
    expect(fonte).toContain('href="#main-content"');
    expect(fonte).toContain("skip-link");
  });

  it("o conteudo principal tem landmark com id alvo do skip-link", () => {
    const fonte = ler("components/layout/AppLayout.tsx");
    expect(fonte).toContain('id="main-content"');
    // O landmark e o proprio elemento `<main>`, que tem role=main implicito. A
    // UX-104 (PR #881) tirou o `role="main"` escrito a mao justamente porque era
    // redundante -- o que este teste precisa garantir e que o alvo do skip-link
    // continua sendo o `<main>`, nao que o atributo exista. Afirmar o atributo
    // reprovava a remocao correta e passaria se alguem trocasse o `<main>` por
    // uma `<div role="main">`, que e o inverso do que a etapa 126 quer.
    expect(fonte).toMatch(/<main\b[^>]*\bid="main-content"/s);
  });

  it("UX-102: o teclado tambem pula direto para o menu e para a busca", () => {
    const fonte = ler("hooks/useAccessibility.tsx");
    expect(fonte).toContain('href="#primary-nav"');
    expect(fonte).toContain('href="#global-search"');
    expect(ler("components/layout/Sidebar.tsx")).toContain('id="primary-nav"');
    expect(ler("components/layout/HeaderSearch.tsx")).toContain('id="global-search"');
  });

  it("item 493: no mobile os skip-links do menu e da busca nao sao oferecidos", () => {
    const fonte = ler("hooks/useAccessibility.tsx");
    // Sidebar (md+) e HeaderSearch (lg+) so renderizam com a mesma largura; abaixo
    // disso o link nao tem alvo e o foco fica preso no que estava antes.
    expect(fonte).toMatch(/href="#primary-nav"[^>]*hidden md:inline-flex/);
    expect(fonte).toMatch(/href="#global-search"[^>]*hidden lg:inline-flex/);
  });

  it("item 493: pular para a busca leva o foco ao botao que abre a busca", () => {
    const fonte = ler("hooks/useAccessibility.tsx");
    expect(fonte).toContain('alvo.querySelector<HTMLElement>');
  });

  it("toda navegacao tem nome acessivel distinto", () => {
    expect(ler("components/layout/Sidebar.tsx")).toContain('aria-label="Navegação principal"');
    expect(ler("components/layout/MobileSidebar.tsx")).toContain('aria-label="Navegação principal (mobile)"');
    expect(ler("components/layout/MobileBottomNav.tsx")).toContain('aria-label="Navegação inferior"');
  });
});
