import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { InlineLoader, PageLoader } from "../page-loader";

// O repo nao usa os matchers do jest-dom: comparar com toBe/getAttribute.
describe("loaders anunciados (etapa 128)", () => {
  it("PageLoader expoe a area de status com a mensagem padrao", () => {
    render(<PageLoader />);

    const status = screen.getByRole("status");
    expect(status.getAttribute("aria-live")).toBe("polite");
    expect(status.textContent).toContain("Carregando...");
  });

  it("PageLoader usa a mensagem recebida", () => {
    render(<PageLoader message="Buscando pedidos..." />);

    expect(screen.getByRole("status").textContent).toContain("Buscando pedidos...");
  });

  it("InlineLoader anuncia carregamento mesmo sem texto visivel", () => {
    render(<InlineLoader />);

    const status = screen.getByRole("status");
    expect(status.getAttribute("aria-live")).toBe("polite");
    expect(status.textContent).toContain("Carregando...");
  });
});
