import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { describe, expect, it } from "vitest";

// Item 218 (etapa 129): o wrapper redirecionado no build e no teste e o que
// garante `aria-hidden` nos icones decorativos. Se o redirecionamento cair, o
// lucide volta a anunciar "grafico" em cada botao sem que nada quebre.

describe("icones do lucide-react - decorativos por padrao (item 218)", () => {
  it("icone sem rotulo sai como aria-hidden", () => {
    const { container } = render(<AlertTriangle />);
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("icone com aria-label continua exposto ao leitor de tela", () => {
    render(<AlertTriangle aria-label="Atencao" />);
    expect(screen.getByLabelText("Atencao")).not.toHaveAttribute("aria-hidden");
  });

  it("icone com role proprio nao e escondido", () => {
    render(<CheckCircle2 role="img" aria-label="Concluido" />);
    expect(screen.getByRole("img", { name: "Concluido" })).not.toHaveAttribute("aria-hidden");
  });

  it("aria-hidden explicito do chamador vence", () => {
    const { container } = render(<Loader2 aria-hidden={false} />);
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "false");
  });

  it("mantem as props visuais do lucide (classe, tamanho, cor)", () => {
    const { container } = render(<AlertTriangle className="text-red-500" size={16} color="red" />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveClass("lucide", "text-red-500");
    expect(svg).toHaveAttribute("width", "16");
    expect(svg).toHaveAttribute("stroke", "red");
  });
});
