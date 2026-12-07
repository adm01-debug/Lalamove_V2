import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AddEditIPDialog } from "../IPWhitelistDialogs";

// Etapa 132 aplicada ao dialogo real: o erro de validacao fica ligado ao campo
// por aria-describedby e o campo marcado com aria-invalid.
const base = {
  open: true,
  onOpenChange: vi.fn(),
  setFormData: vi.fn(),
  isEditing: false,
  isPending: false,
  onSubmit: vi.fn(),
  onReset: vi.fn(),
};

describe("AddEditIPDialog - erro ligado ao campo (etapas 114/132)", () => {
  it("campo de IP e encontrado pelo rotulo", () => {
    render(
      <AddEditIPDialog {...base} formData={{ ip_address: "", description: "", cidr_range: "" }} errors={{}} />,
    );

    expect(screen.getByLabelText(/Endereço IP/).tagName).toBe("INPUT");
  });

  it("erro de IP vira aria-invalid + aria-describedby", () => {
    render(
      <AddEditIPDialog
        {...base}
        formData={{ ip_address: "abc", description: "", cidr_range: "" }}
        errors={{ ip_address: "IP inválido" }}
      />,
    );

    const input = screen.getByLabelText(/Endereço IP/);
    expect(input.getAttribute("aria-invalid")).toBe("true");
    const describedBy = input.getAttribute("aria-describedby");
    expect(describedBy).toBeTruthy();
    expect(document.getElementById(describedBy as string)?.textContent).toBe("IP inválido");
  });

  it("campos sem erro continuam validos e com a dica visivel", () => {
    render(
      <AddEditIPDialog {...base} formData={{ ip_address: "", description: "", cidr_range: "" }} errors={{}} />,
    );

    expect(screen.getByLabelText(/Descrição/).getAttribute("aria-invalid")).toBe("false");
    const cidr = screen.getByLabelText("CIDR Range (opcional)");
    const describedBy = cidr.getAttribute("aria-describedby");
    expect(document.getElementById(describedBy as string)?.textContent).toContain("notação CIDR");
  });
});
