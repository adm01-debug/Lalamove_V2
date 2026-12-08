import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { StaticMapImage } from "../StaticMapImage";

// Etapa 107: o preview de mapa estático reserva o espaço antes do bitmap chegar e
// declara o bitmap como 2x (é o que Mapbox `@2x` / Google `scale=2` devolvem).

const PNG = "data:image/png;base64,AAA";

describe("StaticMapImage", () => {
  it("mostra placeholder enquanto o provedor gera a imagem", () => {
    render(<StaticMapImage width={800} height={500} alt="Mapa" carregando />);
    expect(screen.getByTestId("static-map-placeholder")).toBeTruthy();
  });

  it("declara o bitmap como 2x e reserva o espaço pelo aspect-ratio", () => {
    render(<StaticMapImage image={PNG} width={800} height={500} alt="Mapa estático" />);
    const img = screen.getByAltText("Mapa estático") as HTMLImageElement;
    expect(img.getAttribute("srcset")).toBe(`${PNG} 2x`);
    expect(img.getAttribute("loading")).toBe("lazy");
    const caixa = screen.getByTestId("static-map-image") as HTMLElement;
    expect(caixa.style.aspectRatio).toBe("800 / 500");
  });

  it("some o placeholder quando a imagem carrega", () => {
    render(<StaticMapImage image={PNG} width={800} height={500} alt="Mapa estático" />);
    expect(screen.getByTestId("static-map-placeholder")).toBeTruthy();
    fireEvent.load(screen.getByAltText("Mapa estático"));
    expect(screen.queryByTestId("static-map-placeholder")).toBeNull();
  });
});
