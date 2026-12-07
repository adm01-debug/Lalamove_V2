import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Input } from "../input";
import { FormField } from "../form-field";

// Etapas 114/115/132: rotulo associado ao controle e mensagem de erro ligada
// por aria-describedby/aria-invalid. Matchers nativos (o repo nao usa jest-dom).
describe("FormField (etapa 115)", () => {
  it("associa o rotulo ao controle pelo id gerado", () => {
    render(
      <FormField label="E-mail">
        {(field) => <Input {...field} defaultValue="" />}
      </FormField>,
    );

    const input = screen.getByLabelText("E-mail");
    expect(input.tagName).toBe("INPUT");
    expect(input.getAttribute("aria-invalid")).toBe("false");
    expect(input.getAttribute("aria-describedby")).toBe(null);
  });

  it("liga a mensagem de erro ao campo e marca aria-invalid", () => {
    render(
      <FormField label="IP" error="Informe um IP valido">
        {(field) => <Input {...field} defaultValue="" />}
      </FormField>,
    );

    const input = screen.getByLabelText("IP");
    expect(input.getAttribute("aria-invalid")).toBe("true");

    const errorId = input.getAttribute("aria-describedby");
    expect(errorId).toBeTruthy();
    expect(document.getElementById(errorId as string)?.textContent).toBe("Informe um IP valido");
  });

  it("hint e erro convivem no aria-describedby, na ordem hint -> erro", () => {
    render(
      <FormField label="CIDR" hint="Notacao CIDR" error="Faixa invalida">
        {(field) => <Input {...field} defaultValue="" />}
      </FormField>,
    );

    const ids = (screen.getByLabelText("CIDR").getAttribute("aria-describedby") ?? "").split(" ");
    expect(ids).toHaveLength(2);
    expect(document.getElementById(ids[0])?.textContent).toBe("Notacao CIDR");
    expect(document.getElementById(ids[1])?.textContent).toBe("Faixa invalida");
  });

  it("campo obrigatorio expoe aria-required e marca visual aria-hidden", () => {
    render(
      <FormField label="Motivo" required>
        {(field) => <Input {...field} defaultValue="" />}
      </FormField>,
    );

    // O asterisco fica FORA do <label>: nome acessivel e rotulo tem que ser
    // exatamente "Motivo" (com o "*" dentro, vira "Motivo*" e o campo deixa de
    // ser encontravel por nome exato).
    const input = screen.getByLabelText("Motivo");
    expect(input.getAttribute("aria-required")).toBe("true");
    expect(screen.getByText("Motivo").textContent).toBe("Motivo");
    expect(screen.getByText("*").getAttribute("aria-hidden")).toBe("true");
  });

  it("o error e anunciado como alert", () => {
    render(
      <FormField label="IP" error="Duplicado">
        {(field) => <Input {...field} defaultValue="" />}
      </FormField>,
    );

    expect(screen.getByRole("alert").textContent).toBe("Duplicado");
  });

  it("o id continua estavel entre renders", () => {
    const { rerender } = render(
      <FormField label="IP">{(field) => <Input {...field} defaultValue="" />}</FormField>,
    );
    const first = screen.getByLabelText("IP").id;
    rerender(
      <FormField label="IP" hint="Ajuda">{(field) => <Input {...field} defaultValue="" />}</FormField>,
    );
    expect(screen.getByLabelText("IP").id).toBe(first);
  });

  it("renderiza o slot action ao lado do rotulo sem quebrar a associacao", () => {
    render(
      <FormField label="Senha" action={<a href="/recuperar">Esqueceu a senha?</a>}>
        {(field) => <Input {...field} defaultValue="" />}
      </FormField>,
    );

    expect(screen.getByRole("link", { name: "Esqueceu a senha?" })).toBeTruthy();
    expect(screen.getByLabelText("Senha").tagName).toBe("INPUT");
  });

  it("controle responde a digitacao chegando pelo render-prop", () => {
    render(
      <FormField label="IP">{(field) => <Input {...field} defaultValue="" />}</FormField>,
    );
    const input = screen.getByLabelText("IP") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "10.0.0.1" } });
    expect(input.value).toBe("10.0.0.1");
  });
});
