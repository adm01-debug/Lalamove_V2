import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";

// Etapa 107: reabrir o preview do pedido não pode pedir a mesma imagem estática
// de novo ao provedor. O hook guarda o bitmap no cache do React Query pelo mesmo
// TTL do `geo_cache` (7 dias), então a segunda abertura não faz request.

const callGeo = vi.fn();

vi.mock("@/lib/geo-gateway", () => ({
  callGeo: (...args: unknown[]) => callGeo(...args),
  GeoGatewayError: class GeoGatewayError extends Error {},
}));

import { useMapboxStaticImage } from "../useMapbox";

const IMAGEM = { image: "data:image/png;base64,AAA", width: 800, height: 500, provider: "mapbox" };

function montar() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);
  return { queryClient, wrapper };
}

const params = {
  lng: -46.6544,
  lat: -23.5629,
  zoom: 13,
  width: 800,
  height: 500,
  style: "dark-v11",
  markers: [{ lng: -46.6544, lat: -23.5629, color: "f44336", label: "a" }],
};

beforeEach(() => callGeo.mockReset().mockResolvedValue(IMAGEM));

describe("useMapboxStaticImage — cache do preview", () => {
  it("mesmos parâmetros: a segunda vez não chama o gateway", async () => {
    const { wrapper } = montar();
    const { result } = renderHook(() => useMapboxStaticImage(), { wrapper });

    await act(async () => { await result.current.mutateAsync(params); });
    await act(async () => { await result.current.mutateAsync(params); });

    expect(callGeo).toHaveBeenCalledTimes(1);
  });

  it("parâmetros diferentes: cada imagem é pedida uma vez", async () => {
    const { wrapper } = montar();
    const { result } = renderHook(() => useMapboxStaticImage(), { wrapper });

    await act(async () => { await result.current.mutateAsync(params); });
    await act(async () => { await result.current.mutateAsync({ ...params, zoom: 15 }); });

    expect(callGeo).toHaveBeenCalledTimes(2);
  });

  it("devolve o bitmap e as dimensões para o componente", async () => {
    const { wrapper } = montar();
    const { result } = renderHook(() => useMapboxStaticImage(), { wrapper });

    await act(async () => { await result.current.mutateAsync(params); });
    await waitFor(() => expect(result.current.data).toEqual({ image: IMAGEM.image, width: 800, height: 500 }));
  });
});
