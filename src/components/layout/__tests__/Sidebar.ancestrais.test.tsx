import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: { id: "u1", email: "gestor@promo.com.br", user_metadata: { full_name: "Gestor Teste" } },
    signOut: vi.fn(),
  }),
}));
vi.mock("@/hooks/useTheme", () => ({ useTheme: () => ({ theme: "light", toggleTheme: vi.fn() }) }));
vi.mock("@/hooks/usePermissions", () => ({
  usePermissions: () => ({ userRoles: [{ role: "manager", is_active: true }] }),
}));
vi.mock("@/hooks/usePrefetch", () => ({ usePrefetch: () => ({ getPrefetchProps: () => ({}) }) }));
vi.mock("@/hooks/useSidebarCounts", () => ({
  useSidebarCounts: () => ({ unreadAlerts: 0, pendingApprovals: 0, openIncidents: 0, refetchCounts: vi.fn() }),
}));
vi.mock("@/hooks/useRealtimeSubscriptions", () => ({ useSidebarCountsRealtime: () => {}, useOrdersRealtime: () => {} }));

import { TooltipProvider } from "@/components/ui/tooltip";
import { Sidebar } from "@/components/layout/Sidebar";
import { MobileSidebar } from "@/components/layout/MobileSidebar";

function linkPara(container: HTMLElement, href: string): HTMLAnchorElement {
  const link = container.querySelector<HTMLAnchorElement>(`a[href="${href}"]`);
  if (!link) throw new Error(`link ${href} nao renderizado`);
  return link;
}

function renderLateral(rota: string) {
  return render(
    <MemoryRouter initialEntries={[rota]}>
      <TooltipProvider>
        <Sidebar />
      </TooltipProvider>
    </MemoryRouter>,
  );
}

describe("lateral acende a cadeia de pais (UX-050)", () => {
  it("em /alert-configurations, Alertas fica destacado sem ser a pagina atual", () => {
    const { container } = renderLateral("/alert-configurations");
    const alertas = linkPara(container, "/alerts");
    const config = linkPara(container, "/alert-configurations");
    expect(config.getAttribute("aria-current")).toBe("page");
    expect(alertas.hasAttribute("aria-current")).toBe(false);
    expect(alertas.className).toContain("bg-secondary/40");
  });

  it("em /alerts nada mais fica destacado por ancestral", () => {
    const { container } = renderLateral("/alerts");
    expect(linkPara(container, "/alerts").getAttribute("aria-current")).toBe("page");
    expect(linkPara(container, "/alert-configurations").className).not.toContain("bg-secondary/40");
  });

  it("o menu mobile segue a mesma regra", () => {
    render(
      <MemoryRouter initialEntries={["/alert-configurations"]}>
        <TooltipProvider>
          <MobileSidebar open onOpenChange={() => {}} />
        </TooltipProvider>
      </MemoryRouter>,
    );
    // o drawer monta em portal (document.body), fora do container do render;
    // o cabecalho do drawer tambem tem um Voltar para /alerts, entao olha so o menu.
    const menu = document.body.querySelector<HTMLElement>("nav")!;
    expect(linkPara(menu, "/alerts").className).toContain("bg-secondary/40");
    expect(linkPara(menu, "/alert-configurations").getAttribute("aria-current")).toBe("page");
  });
});