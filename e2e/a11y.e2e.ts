import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { abrirFluxo, exigirAcesso, MOTIVO_SEM_ACESSO } from "./helpers/fluxo";

/**
 * Etapa 134: axe nas telas de maior uso.
 *
 * `@axe-core/playwright` estava no package.json desde o inicio sem nenhum spec
 * usando — ou seja, a barreira de acessibilidade so existia no papel. As telas
 * abaixo cobrem o caminho que todo operador percorre (entrar, ver o painel,
 * listar pedidos, abrir o mapa, aprovar motorista, ajustar configuracao).
 *
 * Reprova em `serious` e `critical`. `moderate`/`minor` continuam visiveis no
 * anexo do relatorio, mas nao derrubam o CI: sao issues de polimento (ordem de
 * titulos, landmark redundante) e bloquear por elas faria o time desligar o
 * teste.
 */

const BLOQUEANTES = new Set(["serious", "critical"]);

type Violacao = {
  id: string;
  impact: string | null;
  help: string;
  nodes: { target: string[] }[];
};

/**
 * `@axe-core/playwright` tipa contra o `playwright-core` da raiz (1.62) e o
 * `@playwright/test` instalado e 1.56: os tipos de `Page` divergem so na versao,
 * a API que o axe usa existe nas duas. O cast evita 10 falsos erros de tipo.
 */
type OpcoesAxe = ConstructorParameters<typeof AxeBuilder>[0];

/** Analisa a pagina e devolve so o que reprova, ja formatado para o log. */
async function auditar(page: Page): Promise<string[]> {
  const resultado = await new AxeBuilder({ page: page as unknown as OpcoesAxe["page"] })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const graves = (resultado.violations as Violacao[]).filter((v) =>
    BLOQUEANTES.has(v.impact ?? ""),
  );
  if (graves.length > 0) {
    await test.info().attach("axe-violacoes", {
      body: JSON.stringify(resultado.violations, null, 2),
      contentType: "application/json",
    });
  }
  return graves.map(
    (v) =>
      `${v.id} (${v.impact}) — ${v.help} — ${v.nodes.length} no(s): ` +
      v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | "),
  );
}

/** Espera a tela assentar: skeleton/loader fora e conteudo principal visivel. */
async function aguardarTela(page: Page): Promise<void> {
  await expect(page.getByRole("main")).toBeVisible({ timeout: 30_000 });
  await expect(
    page.locator(".skeleton, [data-loading=\"true\"], [data-esqueleto]"),
  ).toHaveCount(0, {
    timeout: 15_000,
  });
}

test.describe("Acessibilidade (axe) — telas principais", () => {
  test("login nao tem violacao bloqueante", async ({ page }) => {
    await page.goto("/auth");
    await expect(page.getByRole("button", { name: /entrar/i }).first()).toBeVisible({
      timeout: 30_000,
    });
    expect(await auditar(page)).toEqual([]);
  });

  const ROTAS_AUTENTICADAS = [
    "/dashboard",
    "/orders",
    "/live-map",
    "/approvals",
    "/settings",
  ];

  for (const rota of ROTAS_AUTENTICADAS) {
    test(`${rota} nao tem violacao bloqueante`, async ({ page }) => {
      const abriu = await abrirFluxo(page, rota);
      exigirAcesso(abriu);
      test.skip(!abriu, MOTIVO_SEM_ACESSO);
      await aguardarTela(page);
      expect(await auditar(page)).toEqual([]);
    });
  }
});
