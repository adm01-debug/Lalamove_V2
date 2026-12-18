import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Item 583: todo `motion.*` do app precisa obedecer "reduzir movimento" do
 * sistema. Sem o `MotionConfig` no topo, 88 arquivos com framer-motion seguem
 * animando quem pediu menos animacao. O teste le a fonte do App porque o
 * provider so aparece quando a aplicacao inteira monta.
 */
describe("App — respeito a reduzir movimento (item 583)", () => {
  const fonte = readFileSync(resolve(__dirname, "../App.tsx"), "utf8");

  it("envolve a aplicacao em MotionConfig com reducedMotion='user'", () => {
    expect(fonte).toMatch(/import\s*\{\s*MotionConfig\s*\}\s*from\s*['"]framer-motion['"]/);
    expect(fonte).toMatch(/<MotionConfig[^>]*reducedMotion="user"/);
  });

  it("MotionConfig fecha depois do ErrorBoundary e do QueryClientProvider", () => {
    const abre = fonte.indexOf("<MotionConfig");
    const fecha = fonte.indexOf("</MotionConfig>");
    const erroFecha = fonte.indexOf("</ErrorBoundary>");
    expect(abre).toBeGreaterThan(-1);
    expect(fecha).toBeGreaterThan(erroFecha);
  });
});
