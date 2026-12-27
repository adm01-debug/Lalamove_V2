import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const signIn = vi.fn();

// Etapa 132: erro de validacao do login fica ligado ao campo (aria-invalid +
// aria-describedby), nao apenas num toast.
describe("AuthPage - erros ligados ao campo (etapa 132)", () => {
  // `cleanup()` no `afterEach` roda DEPOIS do automatico do testing-library e
  // com o React que o `resetModules` do proximo caso trouxe ? nao desmonta
  // nada, e os dois formularios ficam no DOM. Limpar o container antes do
  // `resetModules` resolve: cada caso comeca com a tela vazia.
  beforeEach(() => {
    document.body.innerHTML = "";
    vi.resetModules();
    signIn.mockReset();
  });

  const renderPagina = async () => {
    vi.doMock("@/hooks/useAuth", () => ({
      useAuth: () => ({ user: null, loading: false, signIn }),
    }));
    vi.doMock("@/hooks/useLoginLockout", () => ({
      useLoginLockout: () => ({
        lockoutStatus: { isLocked: false, remainingSeconds: 0, attemptCount: 0 },
        checkLockout: vi.fn().mockResolvedValue({ isLocked: false }),
        recordFailedAttempt: vi.fn(),
        clearAttempts: vi.fn(),
        formatRemainingTime: () => "0s",
      }),
    }));
    vi.doMock("@/components/auth/PasskeyLoginButton", () => ({
      PasskeyLoginButton: () => null,
    }));
    vi.doMock("@/integrations/lovable/index", () => ({ lovable: { auth: { signInWithOAuth: vi.fn() } } }));
    vi.doMock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));

    const { AuthPage } = await import("../AuthPage");
    render(
      <MemoryRouter>
        <AuthPage />
      </MemoryRouter>,
    );
    console.log("DBG", document.querySelectorAll("label").length, Array.from(document.querySelectorAll("label")).map((l) => l.textContent + "->" + (l.htmlFor||"")).join(" | "), "inputs", document.querySelectorAll("input").length);
    return screen.getByLabelText(/Email/) as HTMLInputElement;
  };

  it("campo de email marcado como invalido mostra o erro e explica pelo aria-describedby", async () => {
    const email = await renderPagina();

    fireEvent.change(email, { target: { value: "nao-e-email" } });
    fireEvent.change(screen.getByLabelText(/Senha/), { target: { value: "x" } });
    fireEvent.submit(email.closest("form") as HTMLFormElement);

    await waitFor(() => expect(email.getAttribute("aria-invalid")).toBe("true"));
    const describedBy = email.getAttribute("aria-describedby") ?? "";
    expect(document.getElementById(describedBy)?.textContent).toBe("Email inválido");
    expect(signIn).not.toHaveBeenCalled();
  });

  it("ao corrigir o campo o erro e limpo junto com o aria-invalid", async () => {
    const email = await renderPagina();

    fireEvent.change(email, { target: { value: "nao-e-email" } });
    fireEvent.change(screen.getByLabelText(/Senha/), { target: { value: "x" } });
    fireEvent.submit(email.closest("form") as HTMLFormElement);
    await waitFor(() => expect(email.getAttribute("aria-invalid")).toBe("true"));

    fireEvent.change(email, { target: { value: "adm@promo.com" } });
    await waitFor(() => expect(email.getAttribute("aria-invalid")).toBe("false"));
    expect(screen.queryByText("Email inválido")).toBe(null);
  });
});
