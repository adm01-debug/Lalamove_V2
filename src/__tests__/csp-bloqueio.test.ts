import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

// Etapa 133: a CSP precisa realmente bloquear, nao apenas reportar. O modo
// `-Report-Only` foi usado para observar violacoes antes de ligar o bloqueio;
// esta guarda garante que (a) o cabecalho de bloqueio existe, (b) o
// `report-uri` foi preservado e (c) as origens que o app usa continuam na
// lista — ligar a CSP com uma origem faltando quebraria o site.

const vercel = JSON.parse(
  readFileSync(join(process.cwd(), "vercel.json"), "utf8"),
) as {
  headers: Array<{
    source: string;
    headers: Array<{ key: string; value: string }>;
  }>;
};

function valor(key: string): string | undefined {
  for (const bloco of vercel.headers) {
    for (const h of bloco.headers) {
      if (h.key === key) return h.value;
    }
  }
  return undefined;
}

const csp = valor("Content-Security-Policy") ?? "";

function origensDiretiva(diretiva: string): string[] {
  const trecho = csp
    .split(";")
    .map((d) => d.trim())
    .find((d) => d.startsWith(`${diretiva} `));
  return trecho ? trecho.slice(diretiva.length).trim().split(/\s+/) : [];
}

describe("CSP de bloqueio (etapa 133)", () => {
  it("usa o cabecalho de bloqueio, nao o de observacao", () => {
    expect(csp).not.toBe("");
    expect(valor("Content-Security-Policy-Report-Only")).toBeUndefined();
  });

  it("mantem o report-uri para acompanhar violacao", () => {
    expect(origensDiretiva("report-uri")).toEqual([
      "https://iecgydonctmabiijadsf.supabase.co/functions/v1/telemetry-csp-report",
    ]);
  });

  it("trava o que nao tem excecao legitima", () => {
    expect(origensDiretiva("default-src")).toEqual(["'self'"]);
    expect(origensDiretiva("object-src")).toEqual(["'none'"]);
    expect(origensDiretiva("base-uri")).toEqual(["'self'"]);
    expect(origensDiretiva("form-action")).toEqual(["'self'"]);
    expect(origensDiretiva("frame-ancestors")).toEqual(["'none'"]);
  });

  it("libera exatamente as origens que o app consome", () => {
    const connect = origensDiretiva("connect-src");
    for (const origem of [
      "https://*.supabase.co",
      "wss://*.supabase.co",
      "https://api.mapbox.com",
      "https://events.mapbox.com",
      "https://maps.googleapis.com",
      "https://viacep.com.br",
    ]) {
      expect(connect).toContain(origem);
    }
    expect(origensDiretiva("script-src")).toContain("https://maps.googleapis.com");
    expect(origensDiretiva("font-src")).toContain("https://fonts.gstatic.com");
    expect(origensDiretiva("img-src")).toContain("https:");
  });

  it("nao aceita script inline sem hash", () => {
    const script = origensDiretiva("script-src");
    expect(script).not.toContain("'unsafe-inline'");
    expect(script).not.toContain("'unsafe-eval'");
  });
});