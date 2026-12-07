/**
 * Gera `src/contracts/fixtures/contratos.json` — o arquivo que o Vitest do front
 * e os testes Deno das Edge Functions leem.
 *
 * A fonte e `supabase/functions/_shared/contract.fixtures.ts` (um payload por
 * contrato do registro, no formato que a Edge Function recebe). O JSON existe
 * para que o front consiga ler os mesmos payloads sem importar codigo Deno.
 *
 * Uso:
 *   deno run --allow-read --allow-write scripts/contratos/gerar-fixtures.ts
 *   deno run --allow-read scripts/contratos/gerar-fixtures.ts --check
 *
 * `--check` falha quando o JSON commitado nao corresponde a fonte — e o que o
 * `contract.test.ts` roda no CI, para uma fixture nova nao ficar so no Deno.
 */
import {
  EMPTY_VALUE,
  VALID_PAYLOADS,
  WRONG_TYPE,
} from "../../supabase/functions/_shared/contract.fixtures.ts";
import { CONTRACT_REGISTRY, type ContractName } from "../../supabase/functions/_shared/schemas.ts";

const DESTINO = new URL("../../src/contracts/fixtures/contratos.json", import.meta.url);

export interface CasoFixture {
  contrato: string;
  /** Versao do contrato que o front envia hoje (o default da camada). */
  versao: "v1";
  tipo: "valido" | "tipo-errado" | "valor-vazio";
  /** Campo que a validacao tem de apontar quando o caso e invalido. */
  campo?: string;
  payload: unknown;
}

export function montarCasos(): CasoFixture[] {
  const nomes = Object.keys(CONTRACT_REGISTRY).sort() as ContractName[];
  const casos: CasoFixture[] = [];
  for (const nome of nomes) {
    casos.push({ contrato: nome, versao: "v1", tipo: "valido", payload: VALID_PAYLOADS[nome] });
    const tipoErrado = WRONG_TYPE[nome];
    casos.push({
      contrato: nome,
      versao: "v1",
      tipo: "tipo-errado",
      campo: tipoErrado.field,
      payload: tipoErrado.payload,
    });
    const vazio = EMPTY_VALUE[nome];
    if (vazio) {
      casos.push({
        contrato: nome,
        versao: "v1",
        tipo: "valor-vazio",
        campo: vazio.field,
        payload: vazio.payload,
      });
    }
  }
  return casos;
}

export function serializar(): string {
  return `${JSON.stringify({ versao: 1, casos: montarCasos() }, null, 2)}\n`;
}

if (import.meta.main) {
  const conteudo = serializar();
  const checar = Deno.args.includes("--check");
  if (checar) {
    const atual = await Deno.readTextFile(DESTINO).catch(() => "");
    if (atual !== conteudo) {
      console.error(
        "Fixtures de contrato desatualizadas: rode `deno run --allow-read --allow-write scripts/contratos/gerar-fixtures.ts`.",
      );
      Deno.exit(1);
    }
    console.warn("Fixtures de contrato em dia.");
  } else {
    await Deno.writeTextFile(DESTINO, conteudo);
    console.warn(`Fixtures de contrato gravadas em ${new URL(DESTINO).pathname}`);
  }
}
