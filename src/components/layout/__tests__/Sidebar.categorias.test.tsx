import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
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

/** Item 232: a seta da categoria e decorativa e o estado mora no aria-expanded. */
describe("Sidebar — categorias colapsaveis (item 232)", () => {
  it("seta da categoria fica escondida do leitor de tela", () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/orders"]}>
        <TooltipProvider>
          <Sidebar />
        </TooltipProvider>
      </MemoryRouter>,
    );
    const trigger = container.querySelector(".lucide-chevron-down");
    expect(trigger).toBeTruthy();
    expect(trigger?.getAttribute("aria-hidden")).toBe("true");
  });

  it("o gatilho da categoria anuncia aberto/fechado em aria-expanded", () => {
    render(
      <MemoryRouter initialEntries={["/orders"]}>
        <TooltipProvider>
          <Sidebar />
        </TooltipProvider>
      </MemoryRouter>,
    );
    const botoes = screen.getAllByRole("button");
    const comEstado = botoes.filter((b) => b.hasAttribute("aria-expanded"));
    expect(comEstado.length).toBeGreaterThan(0);
  });
});
