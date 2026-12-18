import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";

// Etapa 200 (B-018): cache de permissões e dados administrativos não pode
// sobreviver à troca de usuário quando a sessão cai sem passar pelo botão Sair.

const listeners: Array<(event: string, session: unknown) => void> = [];
const unsubscribe = vi.fn();
const removeAllChannels = vi.fn();
const signOut = vi.fn().mockResolvedValue({ error: null });

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      onAuthStateChange: (cb: (event: string, session: unknown) => void) => {
        listeners.push(cb);
        return { data: { subscription: { unsubscribe } } };
      },
      getSession: () => Promise.resolve({ data: { session: null } }),
      signOut: () => signOut(),
      signInWithPassword: vi.fn(),
    },
    removeAllChannels: () => removeAllChannels(),
  },
}));

vi.mock("@/utils/logger", () => ({ logger: { error: vi.fn() } }));

import { AuthProvider, useAuth } from "../useAuth";

function usuario(id: string) {
  return { user: { id }, access_token: "t" };
}

function montar(queryClient: QueryClient) {
  function Consumidor(): ReactNode {
    useAuth();
    return null;
  }
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient },
      createElement(AuthProvider, null, children));
  return render(createElement(wrapper, null, createElement(Consumidor)), );
}

async function emitir(event: string, session: unknown) {
  await act(async () => {
    listeners.forEach((cb) => cb(event, session));
    await Promise.resolve();
  });
}

beforeEach(() => {
  listeners.length = 0;
  removeAllChannels.mockClear();
});

describe("useAuth — troca de usuário limpa o cache", () => {
  it("SIGNED_OUT limpa o cache mesmo sem clicar em Sair", async () => {
    const qc = new QueryClient();
    qc.setQueryData(["all-user-roles"], [{ id: "1" }]);
    montar(qc);
    await emitir("SIGNED_IN", usuario("admin-1"));
    expect(qc.getQueryData(["all-user-roles"])).toBeDefined();

    await emitir("SIGNED_OUT", null);

    expect(qc.getQueryData(["all-user-roles"])).toBeUndefined();
    expect(removeAllChannels).toHaveBeenCalled();
  });

  it("login de OUTRO usuário não herda o cache do anterior", async () => {
    const qc = new QueryClient();
    montar(qc);
    await emitir("SIGNED_IN", usuario("admin-1"));
    qc.setQueryData(["all-user-roles"], [{ id: "admin-1" }]);

    await emitir("SIGNED_OUT", null);
    await emitir("SIGNED_IN", usuario("viewer-2"));

    expect(qc.getQueryData(["all-user-roles"])).toBeUndefined();
  });

  it("TOKEN_REFRESHED do mesmo usuário NÃO zera o cache", async () => {
    const qc = new QueryClient();
    montar(qc);
    await emitir("SIGNED_IN", usuario("admin-1"));
    qc.setQueryData(["all-user-roles"], [{ id: "admin-1" }]);
    removeAllChannels.mockClear();

    await emitir("TOKEN_REFRESHED", usuario("admin-1"));

    expect(qc.getQueryData(["all-user-roles"])).toEqual([{ id: "admin-1" }]);
    expect(removeAllChannels).not.toHaveBeenCalled();
  });

  it("apaga as conquistas do usuário que saiu, gravadas com id na chave", async () => {
    const qc = new QueryClient();
    localStorage.setItem("achievements:admin-1", "[]");
    localStorage.setItem("achievement-points:admin-1", "10");
    montar(qc);
    await emitir("SIGNED_IN", usuario("admin-1"));

    await emitir("SIGNED_OUT", null);

    expect(localStorage.getItem("achievements:admin-1")).toBeNull();
    expect(localStorage.getItem("achievement-points:admin-1")).toBeNull();
  });
});

describe("useAuth — logout limpa preferências do usuário (QA-201)", () => {
  it("apaga preferências locais e de sessão do usuário anterior e preserva chaves do dispositivo", async () => {
    const qc = new QueryClient();
    localStorage.setItem("lalamove-guardian-theme", "dark");
    localStorage.setItem("theme-settings", '{"mode":"dark"}');
    localStorage.setItem("sound_settings", '{"enabled":false}');
    localStorage.setItem("commandPalette:recentSearches", '["Pedidos"]');
    localStorage.setItem("advanced-reports-presets:v1", "[]");
    localStorage.setItem("mapbox-region-cache:v1", '{"-23,-46":"SP"}');
    localStorage.setItem("lalamove-ui-evento", "{}");
    sessionStorage.setItem("lalamove:navegacao:historico", '["/pedidos"]');
    sessionStorage.setItem("lalamove:scroll-por-rota", "{}");

    montar(qc);
    await emitir("SIGNED_IN", usuario("admin-1"));
    await emitir("SIGNED_OUT", null);

    expect(localStorage.getItem("lalamove-guardian-theme")).toBeNull();
    expect(localStorage.getItem("theme-settings")).toBeNull();
    expect(localStorage.getItem("sound_settings")).toBeNull();
    expect(localStorage.getItem("commandPalette:recentSearches")).toBeNull();
    expect(localStorage.getItem("advanced-reports-presets:v1")).toBeNull();
    expect(localStorage.getItem("mapbox-region-cache:v1")).toBeNull();
    expect(sessionStorage.getItem("lalamove:navegacao:historico")).toBeNull();
    expect(sessionStorage.getItem("lalamove:scroll-por-rota")).toBeNull();
    expect(localStorage.getItem("lalamove-ui-evento")).toBe("{}");
  });
});
