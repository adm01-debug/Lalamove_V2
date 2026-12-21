#!/usr/bin/env node
// Guarda (etapa 45): nenhuma Edge Function nova fica sem contrato.
//
// Regua: toda `supabase/functions/<nome>/index.ts` precisa
//   1. importar a camada de `_shared/contract.ts`; e
//   2. ter entrada em `CONTRACT_REGISTRY` (`_shared/schemas.ts`).
//
// O teste de contrato ja falha quando o REGISTRO deixa de cobrir uma fixture,
// mas ele parte do registro: uma edge nova que nunca foi registrada passava
// liso. Esta guarda comeca pelo disco e cobra o caminho contrario.
//
// Excecoes: as 4 edges que de proposito nao validam payload de negocio
// (legadas de manutencao, `report-uri` do navegador e webhook de terceiro com
// corpo livre). Adicionar nome aqui exige motivo no comentario.
//
// Uso:
//   node scripts/ci/check-edge-contracts.mjs           # exit 1 se houver edge sem contrato
//   node scripts/ci/check-edge-contracts.mjs --listar   # so lista o que foi varrido

import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const RAIZ_PADRAO = "supabase/functions";

// Cada nome aqui precisa de um motivo. Regua: a edge nao aceita payload de
// NEGOCIO escolhido pelo chamador — no maximo le query de OAuth ou o header.
// Edge que le corpo (`req.json`/`req.text`) nunca entra nesta lista.
export const SEM_CONTRATO_POR_DESENHO = new Map([
  // `_shared` nao e edge, e a biblioteca comum.
  ["_shared", "biblioteca compartilhada, nao e endpoint"],
  // Legadas de manutencao manual, documentadas no AGENTS.md.
  ["apply-fixes", "edge legada de manutencao (AGENTS.md)"],
  ["seed-fix-rls", "edge legada de manutencao (AGENTS.md)"],
  // Navegador so manda `report-uri`; nao ha campo de negocio.
  ["telemetry-csp-report", "recebe apenas relatorio CSP do navegador"],
  // Webhook de terceiro com corpo livre; autentica por assinatura.
  ["zapp-callback", "webhook de terceiro, corpo opaco validado por assinatura"],
  // Recebedor da malha de eventos (kit promo-tarefas vendorizado). O corpo JA tem
  // contrato, so nao e o desta casa: o envelope e conferido pelo kit contra os
  // contratos publicados do ecossistema (contratos/eventos/<tipo>/v1.json, modo
  // PROMO_EVENTOS_CONTRATO=exigir) e a autenticacao e HMAC sobre os BYTES CRUS.
  // A camada _shared/contract.ts nao cabe aqui por tres razoes: ela resolve a
  // versao em `x-contract-version`, que o despachante dos outros sistemas nunca
  // manda; o default dela e `v1`, que esta em DEPRECATED_VERSIONS, entao todo
  // evento da malha nasceria marcado como obsoleto; e o index.ts e copia literal
  // do kit, conferida por scripts/check-promo-tarefas.mjs, que reprova se editado.
  ["eventos-inbox", "recebedor da malha: contrato e do ecossistema (contratos/eventos/*), assinatura HMAC sobre bytes crus"],
  // Retorno de OAuth: o portal manda `code`/`state`/`error` na QUERY, nunca corpo.
  ["bitrix24-oauth-callback", "retorno de OAuth do Bitrix, parametros so na query"],
  // Cron/acao autenticada por JWT: nenhuma le `req.json`/`req.text`.
  ["dp-sync", "sincronizacao por cron sem corpo; papel vem do JWT"],
  ["singu-sync", "sincronizacao por cron sem corpo; papel vem do JWT"],
  ["mfa-session-log", "registro autenticado por Bearer, sem corpo"],
]);

/** Nomes de contrato declarados em `CONTRACT_REGISTRY` (chaves no topo do objeto). */
export function nomesNoRegistro(fonteSchemas) {
  const inicio = fonteSchemas.indexOf("export const CONTRACT_REGISTRY");
  if (inicio === -1) return null;
  const corpo = fonteSchemas.slice(inicio);
  const nomes = new Set();
  for (const m of corpo.matchAll(/^\s{2}"([a-z0-9-]+)":\s*\{\s*v1:/gm)) nomes.add(m[1]);
  return nomes;
}

/**
 * A edge interpreta o CORPO como JSON? `req.text()` sozinho nao conta: e o caso
 * do webhook assinado (HMAC sobre os bytes crus) e do relatorio CSP, onde o corpo
 * e opaco por definicao e um schema de campos seria ficcao.
 */
export function leCorpoComoJson(fonte) {
  if (/await\s+req\.json\s*\(/.test(fonte)) return true;
  // `JSON.parse(await req.text())` e a forma manual do mesmo acesso por campo.
  return /JSON\.parse\s*\(\s*(await\s+)?req\.text\s*\(/.test(fonte);
}

/** Edges presentes no disco (`<nome>/index.ts`). */
export function edgesNoDisco(raiz) {
  return readdirSync(raiz, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(path.join(raiz, d.name, "index.ts")))
    .map((d) => d.name)
    .sort();
}

/**
 * Problemas encontrados. `entrada` e `registro` vem injetados para o teste nao
 * depender do disco.
 */
export function acharProblemas({ entrada, registro, raiz = RAIZ_PADRAO }) {
  const edges = edgesNoDisco(raiz);
  const problemas = [];

  if (!registro) {
    problemas.push({ tipo: "registro-ilegivel", edge: "(todas)", detalhe: "CONTRACT_REGISTRY nao encontrado em _shared/schemas.ts" });
    return { problemas, edges };
  }

  for (const nome of edges) {
    const fonte = readFileSync(path.join(raiz, nome, "index.ts"), "utf8");

    if (SEM_CONTRATO_POR_DESENHO.has(nome)) {
      // A dispensa so vale para corpo OPACO (HMAC, relatorio do navegador). Se a
      // edge ler campo do JSON, o chamador escolhe dado de negocio e o contrato
      // deixa de ser opcional.
      if (leCorpoComoJson(fonte) && nome !== "_shared") {
        problemas.push({
          tipo: "dispensa-invalida",
          edge: nome,
          detalhe: "dispensada do contrato, mas interpreta o corpo como JSON — remova a dispensa",
        });
      }
      continue;
    }

    const usaCamada = /from\s+["']\.\.\/_shared\/contract\.ts["']/.test(fonte);
    const noRegistro = registro.has(nome);

    if (!usaCamada) {
      problemas.push({ tipo: "sem-camada", edge: nome, detalhe: "index.ts nao importa ../_shared/contract.ts" });
    }
    if (!noRegistro) {
      problemas.push({ tipo: "fora-do-registro", edge: nome, detalhe: `"${nome}" ausente de CONTRACT_REGISTRY em _shared/schemas.ts` });
    }
  }

  for (const nome of registro) {
    if (!edges.includes(nome)) {
      problemas.push({ tipo: "registro-orfao", edge: nome, detalhe: `"${nome}" esta em CONTRACT_REGISTRY mas nao existe supabase/functions/${nome}/index.ts` });
    }
  }

  void entrada;
  return { problemas, edges };
}

function main(argv) {
  const raiz = RAIZ_PADRAO;
  if (!existsSync(raiz)) {
    console.error(`[edge-contracts] RAIZ ${raiz} nao existe — rode da raiz do repo.`);
    process.exit(1);
  }
  const schemasPath = path.join(raiz, "_shared", "schemas.ts");
  const registro = existsSync(schemasPath) ? nomesNoRegistro(readFileSync(schemasPath, "utf8")) : null;

  const { problemas, edges } = acharProblemas({ entrada: null, registro, raiz });

  if (argv.includes("--listar")) {
    console.log(`[edge-contracts] ${edges.length} edges: ${edges.join(", ")}`);
    console.log(`[edge-contracts] registro: ${registro ? [...registro].sort().join(", ") : "(ilegivel)"}`);
    return 0;
  }

  if (problemas.length === 0) {
    console.log(`[edge-contracts] OK — ${edges.length} edges, ${registro.size} contratos no registro, nenhum orfao.`);
    return 0;
  }

  console.error(`[edge-contracts] ${problemas.length} problema(s):`);
  for (const p of problemas) console.error(`  - [${p.tipo}] ${p.edge}: ${p.detalhe}`);
  console.error(
    "\nToda edge com payload de negocio precisa (1) importar `_shared/contract.ts` e (2) ter\n" +
      "entrada em CONTRACT_REGISTRY, com fixtures em contract.test.ts. Se a edge nao le\n" +
      "corpo e nao aceita payload de negocio, adicione o nome em SEM_CONTRATO_POR_DESENHO\n" +
      "com o motivo (a dispensa e revogada sozinha no dia em que a edge passar a ler corpo).",
  );
  return 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(main(process.argv.slice(2)));
}
