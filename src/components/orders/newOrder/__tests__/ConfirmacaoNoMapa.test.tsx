import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import type { GeoAddress } from "@/hooks/useGeoSearch";

const mutate = vi.fn();
let mapaState: { data?: { image: string; width: number; height: number; provider: string }; isPending: boolean } = {
  data: undefined,
  isPending: false,
};

vi.mock("@/hooks/useGeo", () => ({
  useStaticMap: () => ({ ...mapaState, mutate }),
}));

import { ConfirmacaoNoMapa } from "../ConfirmacaoNoMapa";

function geo(over: Partial<GeoAddress> = {}): GeoAddress {
  return {
    formatted: "Rua XV de Novembro, 100 - Centro, Curitiba - PR",
    place_id: "place-1",
    location: { lat: -25.4296, lng: -49.2712 },
    components: {},
    provider: "mapbox",
    precision: "exact",
    routable_point: null,
    ...over,
  };
}

describe("ConfirmacaoNoMapa", () => {
  beforeEach(() => {
    mutate.mockClear();
    mapaState = { data: undefined, isPending: false };
  });

  it("nao renderiza nada sem endereco resolvido", () => {
    const { container } = render(<ConfirmacaoNoMapa geo={null} lado="coleta" />);
    expect(container).toBeEmptyDOMElement();
    expect(mutate).not.toHaveBeenCalled();
  });

  it("nao renderiza quando o provedor nao devolveu coordenada", () => {
    const { container } = render(
      <ConfirmacaoNoMapa geo={geo({ location: null, routable_point: null })} lado="entrega" />,
    );
    expect(container).toBeEmptyDOMElement();
    expect(mutate).not.toHaveBeenCalled();
  });

  it("pede a imagem estatica centrada no ponto, com marcador", async () => {
    render(<ConfirmacaoNoMapa geo={geo()} lado="coleta" />);
    await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));
    const req = mutate.mock.calls[0][0];
    expect(req.center).toEqual({ lat: -25.4296, lng: -49.2712 });
    expect(req.markers).toEqual([{ lat: -25.4296, lng: -49.2712, color: "e11d48", label: "a" }]);
    expect(req.width).toBe(360);
    expect(req.height).toBe(200);
  });

  it("usa o ponto roteavel como centro, nao o centroide do imovel", async () => {
    render(
      <ConfirmacaoNoMapa geo={geo({ routable_point: { lat: -25.43, lng: -49.27 } })} lado="coleta" />,
    );
    await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));
    expect(mutate.mock.calls[0][0].center).toEqual({ lat: -25.43, lng: -49.27 });
    expect(
      screen.getByText(/ponto de parada do veículo/i),
    ).toBeInTheDocument();
  });

  it("precisao exata nao pede conferencia", async () => {
    render(<ConfirmacaoNoMapa geo={geo({ precision: "exact" })} lado="coleta" />);
    await waitFor(() => expect(mutate).toHaveBeenCalled());
    expect(screen.getByText("Número exato")).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("precisao baixa avisa que o numero nao foi localizado", async () => {
    render(<ConfirmacaoNoMapa geo={geo({ precision: "low" })} lado="entrega" />);
    await waitFor(() => expect(mutate).toHaveBeenCalled());
    expect(screen.getByText("Só a rua")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/não localizou o número exato/i);
  });

  it("precisao ausente cai em 'Nao informado' e avisa", async () => {
    render(<ConfirmacaoNoMapa geo={geo({ precision: undefined })} lado="coleta" />);
    await waitFor(() => expect(mutate).toHaveBeenCalled());
    expect(screen.getByText("Não informado")).toBeInTheDocument();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("mostra o pino assim que o provedor devolve a imagem", async () => {
    mapaState = {
      data: { image: "data:image/png;base64,AAA", width: 360, height: 200, provider: "mapbox" },
      isPending: false,
    };
    render(<ConfirmacaoNoMapa geo={geo()} lado="coleta" />);
    const img = await screen.findByAltText(/Mapa do ponto de coleta/i);
    expect(img).toHaveAttribute("src", "data:image/png;base64,AAA");
  });
});
