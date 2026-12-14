import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  TTL_RASCUNHO_MS,
  VERSAO_RASCUNHO,
  lerRascunhoPedido,
  salvarRascunhoPedido,
  limparRascunhoPedido,
  limparRascunhosDePedido,
} from "@/lib/rascunhoPedido";

const CHAVE = "lalamove:newOrderDraft";

describe("rascunho do novo pedido", () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  it("grava e devolve o mesmo formulario e as coordenadas", () => {
    const em = salvarRascunhoPedido({
      form: { senderName: "Ana", city: "SAO_PAULO" },
      pickupGeo: { lat: -25.43, lng: -49.27 },
      deliveryGeo: null,
    });
    const lido = lerRascunhoPedido();
    expect(em).toBeGreaterThan(0);
    expect(lido?.versao).toBe(VERSAO_RASCUNHO);
    expect(lido?.form.senderName).toBe("Ana");
    expect(lido?.pickupGeo).toEqual({ lat: -25.43, lng: -49.27 });
    expect(lido?.deliveryGeo).toBeNull();
  });

  it("descarta rascunho mais velho que o TTL", () => {
    salvarRascunhoPedido({ form: { senderName: "Ana" }, pickupGeo: null, deliveryGeo: null }, 1_000);
    expect(lerRascunhoPedido(1_000 + TTL_RASCUNHO_MS + 1)).toBeNull();
    expect(sessionStorage.getItem(CHAVE)).toBeNull();
  });

  it("descarta rascunho de versao anterior do shape", () => {
    sessionStorage.setItem(
      CHAVE,
      JSON.stringify({ versao: 0, salvoEm: Date.now(), form: { senderName: "Ana" } }),
    );
    expect(lerRascunhoPedido()).toBeNull();
    expect(sessionStorage.getItem(CHAVE)).toBeNull();
  });

  it("nao quebra com JSON corrompido", () => {
    sessionStorage.setItem(CHAVE, "{nao-e-json");
    expect(lerRascunhoPedido()).toBeNull();
    expect(sessionStorage.getItem(CHAVE)).toBeNull();
  });

  it("limpar apaga so a chave do pedido", () => {
    sessionStorage.setItem("outra:coisa", "x");
    salvarRascunhoPedido({ form: {}, pickupGeo: null, deliveryGeo: null });
    limparRascunhoPedido();
    expect(lerRascunhoPedido()).toBeNull();
    expect(sessionStorage.getItem("outra:coisa")).toBe("x");
  });

  it("logout varre rascunhos dos dois storages (UX-121)", () => {
    sessionStorage.setItem("lalamove:newOrderDraft", "{}");
    localStorage.setItem("lalamove:newOrderDraft", "{}");
    sessionStorage.setItem("lalamove:theme", "dark");
    limparRascunhosDePedido();
    expect(sessionStorage.getItem("lalamove:newOrderDraft")).toBeNull();
    expect(localStorage.getItem("lalamove:newOrderDraft")).toBeNull();
    expect(sessionStorage.getItem("lalamove:theme")).toBe("dark");
  });

  it("nao grava quando o storage esta bloqueado", () => {
    const spy = vi.spyOn(window, "sessionStorage", "get").mockImplementation(() => {
      throw new Error("bloqueado");
    });
    expect(salvarRascunhoPedido({ form: { a: 1 }, pickupGeo: null, deliveryGeo: null })).toBe(0);
    spy.mockRestore();
  });
});
