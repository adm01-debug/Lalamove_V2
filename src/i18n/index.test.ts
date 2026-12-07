import { afterAll, describe, expect, it } from "vitest";

import i18n from "./index";

describe("i18n - <html lang> acompanha o idioma (etapa 119)", () => {
  afterAll(async () => {
    await i18n.changeLanguage("pt-BR");
  });

  it("reflete o idioma ativo no boot", () => {
    expect(document.documentElement.lang).toBe(i18n.language);
  });

  it("acompanha cada troca de idioma", async () => {
    await i18n.changeLanguage("en");
    expect(document.documentElement.lang).toBe("en");

    await i18n.changeLanguage("es");
    expect(document.documentElement.lang).toBe("es");
  });
});
