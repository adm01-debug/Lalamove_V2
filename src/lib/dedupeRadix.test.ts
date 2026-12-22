// Regressao do budget de bundle (22/12/2026): `@radix-ui/react-alert-dialog`
// 1.2.1 fixa `@radix-ui/react-dialog` 1.3.1, enquanto o topo pede ^1.3.4. Eram
// duas copias do dialog no bundle (4,1 KB gzip no chunk react-vendor, que
// reprovava toda PR com 452,9 KB contra teto de 448,9). O lock tem o alert-dialog
// apontado para o dialog do topo; este teste impede que uma instalacao nova
// recrie a copia aninhada.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";



describe("radix sem copia aninhada do dialog", () => {
  it("nao existe node_modules/@radix-ui/react-alert-dialog/node_modules/@radix-ui/react-dialog", () => {
    expect(
      existsSync(
        "node_modules/@radix-ui/react-alert-dialog/node_modules/@radix-ui/react-dialog/package.json",
      ),
    ).toBe(false);
  });

  it("o lock nao declara versao duplicada do react-dialog", () => {
    const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
    const copias = Object.keys(lock.packages).filter((chave) =>
      chave.endsWith("node_modules/@radix-ui/react-dialog"),
    );
    expect(copias).toEqual(["node_modules/@radix-ui/react-dialog"]);
  });
});
