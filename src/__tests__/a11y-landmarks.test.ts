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
    // UX-104: `<main>` ja e landmark por si; o role="main" explicito era
    // redundante e confundia o leitor de tela com dois papeis no mesmo no.
    expect(fonte).toMatch(/<main[\s\S]{0,120}id="main-content"/);
    expect(fonte).not.toContain('role="main"');
  });

  it("toda navegacao tem nome acessivel distinto", () => {
    expect(ler("components/layout/Sidebar.tsx")).toContain('aria-label="Navegação principal"');
    expect(ler("components/layout/MobileSidebar.tsx")).toContain('aria-label="Navegação principal (mobile)"');
    expect(ler("components/layout/MobileBottomNav.tsx")).toContain('aria-label="Navegação inferior"');
  });
});
