import { describe, expect, it } from "vitest";
import { ativarFontes } from "../fontes";

describe("ativarFontes", () => {
  it("troca media print por all no stylesheet de fontes", () => {
    document.head.innerHTML =
      '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Jakarta" media="print" data-fontes />';
    const link = document.head.querySelector<HTMLLinkElement>("link[data-fontes]")!;
    expect(link.media).toBe("print");

    ativarFontes();

    expect(link.media).toBe("all");
  });

  it("nao toca em outros stylesheets", () => {
    document.head.innerHTML =
      '<link rel="stylesheet" href="/app.css" media="print" /><link rel="stylesheet" href="https://fonts.googleapis.com/x" media="print" data-fontes />';
    ativarFontes();
    const [outro] = document.head.querySelectorAll<HTMLLinkElement>("link");
    expect(outro.media).toBe("print");
  });

  it("nao lanca erro quando nao ha link de fontes", () => {
    document.head.innerHTML = "";
    expect(() => ativarFontes()).not.toThrow();
  });
});
