import { afterAll, describe, expect, it } from "vitest";

import i18n, { changeLanguage, resources } from "./index";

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

describe("i18n - idioma sob demanda (etapa 96)", () => {
  it("só o pt-BR entra no bundle inicial", () => {
    expect(Object.keys(resources)).toEqual(["pt-BR"]);
  });

  it("ao escolher inglês, o idioma é carregado antes da troca", async () => {
    await changeLanguage("en");

    expect(i18n.language).toBe("en");
    expect(i18n.t("orders.noOrders")).toBe("No orders found");
  });
});
