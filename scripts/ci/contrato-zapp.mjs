#!/usr/bin/env node
/**
 * Etapa 19 do plano de mensageria: o contrato Zapp <-> Lalamove e UM documento
 * (`docs/integracoes/zapp-messaging-api.yaml`) que o outro repositorio possui
 * copiado. Sem verificacao, o YAML vira documentacao decorativa: basta alguem
 * renomear um campo no codigo (ou no YAML) para os dois lados divergirem em
 * silencio, e a divergencia so aparece com motorista real na rua.
 *
 * Este guarda fecha o ciclo para a metade Lalamove:
 *  C1 â€” eventos de callback no YAML == CALLBACK_EVENTS em `zapp-callback/payload.ts`
 *  C2 â€” enum de status no YAML == PROVIDER_STATUSES
 *  C3 â€” enum de ErrorCode no YAML == chaves de ERROR_CODE_ACTIONS
 *  C4 â€” `x-error-actions` no YAML == valores de ERROR_CODE_ACTIONS
 *  C5 â€” `x-http-status-map` no YAML == switch de `errorCodeFromResponse`
 *  C6 â€” todo webhook declara `required: [event, data]` (o envelope da etapa 16)
 *  C7 â€” SHA-256 do YAML bate com CONTRATO_SHA256
 *  C8 â€” `info.version` do YAML == `X-Api-Version` do canal e do callback (etapa 18)
 *
 * C7 e o que trava a copia do outro lado: o hash publicado e o que o Zapp fixa
 * no CI dele. Mudar o contrato exige (a) bumpar o hash aqui, (b) avisar o lado
 * Zapp no mesmo PR â€” nao da para mudar calado e "so documentar depois".
 *
 * Uso: node scripts/ci/contrato-zapp.mjs [--verbose]
 * Saida: 0 = contrato coerente, 1 = divergencia.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const CONTRATO_PATH = 'docs/integracoes/zapp-messaging-api.yaml';
export const PAYLOAD_PATH = 'supabase/functions/zapp-callback/payload.ts';
export const CANAIS_PATH = 'supabase/functions/_shared/channels/zapp.ts';
export const CALLBACK_PATH = 'supabase/functions/zapp-callback/index.ts';

/**
 * SHA-256 do YAML publicado. Mudou o contrato -> atualize aqui E avise o lado
 * Zapp; os dois repos fixam o mesmo numero.
 */
export const CONTRATO_SHA256 = '465c2adc9318046ba7faaecc6dbb56911a8890ff73384b6a4c46af67edb22d17';

/** Valor usado quando o pin ainda nao existe (gera o numero) ou em teste. */
export const SENTINELA_SEM_PIN = '__HASH__';

const RAIZ = fileURLToPath(new URL('../..', import.meta.url));

function listaDeStrings(bruto) {
  return bruto
    .split(',')
    .map((valor) => valor.trim().replace(/^['"]|['"]$/gu, ''))
    .filter(Boolean);
}

/** `const: message.status` â€” um por webhook do YAML. */
export function parseEventosDoYaml(texto) {
  const eventos = new Set();
  for (const m of texto.matchAll(/^\s+const:\s*((?:message|contact|channel)\.[a-z_]+)\s*$/gmu)) {
    eventos.add(m[1]);
  }
  return [...eventos];
}

/** Enum de um schema nomeado em `components.schemas`, nas duas formas (inline e em bloco). */
export function parseEnumDoSchema(texto, nome) {
  const bloco = texto.match(new RegExp(`^    ${nome}:\\n([\\s\\S]*?)(?=^    [A-Z][A-Za-z]*:|^[a-z])`, 'mu'));
  if (!bloco) return [];
  const inline = bloco[1].match(/enum:\s*\[([^\]]*)\]/u);
  if (inline) return listaDeStrings(inline[1]);
  const emBloco = bloco[1].match(/enum:\n((?:\s+-\s*[^\n]+\n)+)/u);
  if (!emBloco) return [];
  return [...emBloco[1].matchAll(/-\s*([A-Za-z_][\w]*)/gu)].map((m) => m[1]);
}

/** Mapa `chave: valor` sob `<topo>:` ... `map:` do YAML. */
export function parseMapaDoYaml(texto, topo) {
  const secao = texto.match(new RegExp(`^${topo}:\\n([\\s\\S]*)$`, 'mu'));
  if (!secao) return {};
  const map = secao[1].match(/^  map:\n((?:    .*\n)+)/mu);
  if (!map) return {};
  const saida = {};
  for (const linha of map[1].split('\n')) {
    const par = linha.match(/^\s{4}'?([\w-]+)'?:\s*([\w-]+)\s*$/u);
    if (par) saida[par[1]] = par[2];
  }
  return saida;
}

/** Constantes de `zapp-callback/payload.ts`. */
export function parseConstantesDoPayload(texto) {
  const eventos = texto.match(/export const CALLBACK_EVENTS = \[([\s\S]*?)\] as const;/u);
  const statuses = texto.match(/export const PROVIDER_STATUSES = \[([\s\S]*?)\] as const;/u);
  const acoes = texto.match(/export const ERROR_CODE_ACTIONS: Record<string, ErrorAction> = \{([\s\S]*?)\n\};/u);
  const mapa = {};
  if (acoes) {
    for (const par of acoes[1].matchAll(/(\w+):\s*"(\w+)"/gu)) mapa[par[1]] = par[2];
  }
  return {
    eventos: eventos ? listaDeStrings(eventos[1]) : [],
    statuses: statuses ? listaDeStrings(statuses[1]) : [],
    acoes: mapa,
  };
}

/** `case 401:` -> `return "unauthorized";` do `errorCodeFromResponse`. */
export function parseMapaDeStatusHttp(canais) {
  const saida = {};
  for (const m of canais.matchAll(/case (\d{3}):\s*\n\s*return "(\w+)";/gu)) {
    saida[m[1]] = m[2];
  }
  return saida;
}

/** `info.version` do YAML — o numero que o header `X-Api-Version` carrega. */
export function parseVersaoDoYaml(texto) {
  const info = texto.match(/^info:\n([\s\S]*?)(?=^[a-z])/mu);
  if (!info) return '';
  const versao = info[1].match(/^ {2}version:\s*'?"?([\w.-]+)'?"?\s*$/mu);
  return versao ? versao[1] : '';
}

/** `export const API_VERSION = "1";` do canal (envio). */
export function parseVersaoDoCanal(canais) {
  const m = canais.match(/export const API_VERSION\s*=\s*["']([\w.-]+)["']/u);
  return m ? m[1] : '';
}

/** `export const API_VERSION = 1;` do callback (recebimento). */
export function parseVersaoDoCallback(callback) {
  const m = callback.match(/export const API_VERSION\s*=\s*["']?([\w.-]+)["']?/u);
  return m ? m[1] : '';
}

export function sha256(texto) {
  return createHash('sha256').update(texto, 'utf8').digest('hex');
}

function iguais(a, b) {
  return a.length === b.length && [...a].sort().join(',') === [...b].sort().join(',');
}

/** Compara os dois lados e devolve os problemas encontrados. */
export function compararContrato({ yaml, payload, canais, callback = '', shaEsperado = CONTRATO_SHA256 }) {
  const problemas = [];
  const yamlEventos = parseEventosDoYaml(yaml);
  const yamlStatus = parseEnumDoSchema(yaml, 'Status');
  const yamlCodigos = parseEnumDoSchema(yaml, 'ErrorCode');
  const yamlAcoes = parseMapaDoYaml(yaml, 'x-error-actions');
  const yamlHttp = parseMapaDoYaml(yaml, 'x-http-status-map');
  const codigo = parseConstantesDoPayload(payload);
  const httpCanais = parseMapaDeStatusHttp(canais);

  if (!iguais(yamlEventos, codigo.eventos)) {
    problemas.push(`C1 eventos: YAML ${yamlEventos.join(',')} != codigo ${codigo.eventos.join(',')}`);
  }
  if (!iguais(yamlStatus, codigo.statuses)) {
    problemas.push(`C2 status: YAML ${yamlStatus.join(',')} != codigo ${codigo.statuses.join(',')}`);
  }
  if (!iguais(yamlCodigos, Object.keys(codigo.acoes))) {
    problemas.push(`C3 codigos: YAML ${yamlCodigos.join(',')} != codigo ${Object.keys(codigo.acoes).join(',')}`);
  }
  if (!iguais(Object.keys(yamlAcoes), Object.keys(codigo.acoes))) {
    problemas.push(`C4 x-error-actions: chaves do YAML != ERROR_CODE_ACTIONS`);
  }
  for (const [nome, valor] of Object.entries(yamlAcoes)) {
    if (codigo.acoes[nome] !== valor) {
      problemas.push(`C4 x-error-actions: ${nome} -> ${valor} no YAML, ${codigo.acoes[nome]} no codigo`);
    }
  }
  if (!iguais(Object.keys(yamlHttp), Object.keys(httpCanais))) {
    problemas.push(`C5 x-http-status-map: status ${Object.keys(yamlHttp).join(',')} != codigo ${Object.keys(httpCanais).join(',')}`);
  }
  for (const [status, valor] of Object.entries(yamlHttp)) {
    if (httpCanais[status] !== valor) {
      problemas.push(`C5 x-http-status-map: ${status} -> ${valor} no YAML, ${httpCanais[status]} no codigo`);
    }
  }
  const webhooks = [...yaml.matchAll(/^  (?:message|contact|channel)\.[a-z_]+:\n/gmu)].length;
  const envelopes = [...yaml.matchAll(/required: \[event, data\]/gu)].length;
  if (webhooks !== envelopes) {
    problemas.push(`C6 envelope: ${webhooks} webhooks e apenas ${envelopes} declarando required: [event, data]`);
  }
  const sha = sha256(yaml);
  if (shaEsperado !== SENTINELA_SEM_PIN && sha !== shaEsperado) {
    problemas.push(`C7 hash do contrato: YAML ${sha} != fixado ${shaEsperado} â€” bumpe CONTRATO_SHA256 e avise o lado Zapp`);
  }
  // C8: versão do contrato. O header `X-Api-Version` que o Lalamove envia tem
  // que ser o mesmo número publicado no YAML, e o callback ecoa o mesmo.
  const yamlVersao = parseVersaoDoYaml(yaml);
  const canalVersao = parseVersaoDoCanal(canais);
  const callbackVersao = callback ? parseVersaoDoCallback(callback) : canalVersao;
  if (!yamlVersao) {
    problemas.push('C8 versao: YAML sem info.version');
  }
  if (canalVersao !== yamlVersao) {
    problemas.push(`C8 versao: X-Api-Version do canal "${canalVersao}" != info.version "${yamlVersao}"`);
  }
  if (callbackVersao !== yamlVersao) {
    problemas.push(`C8 versao: X-Api-Version do callback "${callbackVersao}" != info.version "${yamlVersao}"`);
  }
  return problemas;
}

function principal() {
  const ler = (rel) => readFileSync(path.join(RAIZ, rel), 'utf8');
  const problemas = compararContrato({
    yaml: ler(CONTRATO_PATH),
    payload: ler(PAYLOAD_PATH),
    canais: ler(CANAIS_PATH),
    callback: ler(CALLBACK_PATH),
  });
  if (process.argv.includes('--verbose')) {
    console.log(`contrato ${CONTRATO_PATH} sha256=${sha256(ler(CONTRATO_PATH))}`);
  }
  if (problemas.length === 0) {
    console.log('Contrato Zapp <-> Lalamove coerente (eventos, status, codigos, acoes, envelope e hash).');
    process.exit(0);
  }
  console.error(`Contrato Zapp <-> Lalamove divergente (${problemas.length}):`);
  for (const p of problemas) console.error(`  - ${p}`);
  process.exit(1);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) principal();