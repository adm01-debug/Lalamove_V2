#!/usr/bin/env node
// Impede que repositório, n8n workflows ou docs voltem a carregar credencial de produção.
//
// MOTIVO (28/11/2026): a API key e o segredo HMAC da Lalamove estavam em texto puro nos
// exports dos workflows n8n e foram mergeados em `main` por a varredura anterior so
// procurar formatos que nao incluiam `pk_prod_`/`sk_prod_`. Repositorio publico: qualquer
// clone distribuia a chave, e quem a tivesse podia criar e cancelar fretes pagos na conta.
//
// O que ela faz: varre os arquivos versionados de codigo, automação e documentação
// procurando os formatos de credencial que existem neste projeto. `.git` e `dist` ficam fora.
//
// NUNCA imprime o valor encontrado: a violacao sai como arquivo:linha + o nome do formato.
//
// Uso:
//   node scripts/ci/check-repo-secrets.mjs [--root .]
// Codigo de saida: 0 = limpo, 1 = violacao, 2 = uso/ambiente errado (fail-closed).

import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { inflateRawSync } from 'node:zlib';

const EXTENSOES = [
  '.md', '.json', '.html', '.py', '.mjs', '.js', '.ts', '.tsx', '.sh', '.yml', '.yaml', '.sql', '.docx',
  // Etapa 002: extensoes que ja estavam versionadas e nunca eram lidas. Um
  // `sk_prod_` dentro de `.txt` passava com a CI verde.
  '.txt', '.toml', '.ini', '.cfg', '.csv', '.env', '.example', '.properties', '.xml', '.ps1',
  // Containers zip do Office: o valor fica dentro do zip, entao precisam de leitura propria
  // (ler o binario como utf-8 nao acha nada). Ver `lerZipTexto`.
  '.xlsx', '.pptx',
];
// Arquivos sem extensao que carregam configuracao (`.env`, `.npmrc`).
const NOMES_EXATOS = new Set(['.env', '.env.local', '.env.production', '.npmrc', '.pypirc']);
const IGNORAR = new Set(['.git', 'dist', 'node_modules', '.wsl', 'coverage']);

// Cada formato diz o que e, para a mensagem ser acionavel sem revelar o valor.
export const FORMATOS = [
  { nome: 'chave de API de producao Lalamove (pk_prod_)', re: /\bpk_prod_[A-Za-z0-9]{16,}/u },
  { nome: 'segredo HMAC de producao Lalamove (sk_prod_)', re: /\bsk_prod_[A-Za-z0-9]{16,}/u },
  { nome: 'token pessoal da Management API do Supabase (sbp_)', re: /\bsbp_[a-f0-9]{40}\b/u },
  { nome: 'chave publicavel do Supabase (sb_publishable_)', re: /\bsb_publishable_[A-Za-z0-9_-]{20,}/u },
  { nome: 'chave secreta do Supabase (sb_secret_)', re: /\bsb_secret_[A-Za-z0-9_-]{20,}/u },
  { nome: 'token do Mapbox', re: /\bpk\.[A-Za-z0-9]{40,}\b/u },
  { nome: 'token secreto do Mapbox', re: /\bsk\.[A-Za-z0-9_.]{40,}\b/u },
  { nome: 'webhook do Bitrix24 com token embutido (/rest/1/<token>/)', re: /\/rest\/1\/[A-Za-z0-9]{20,}\//u },
];

/** Retorna true se o arquivo deve ser varrido. */
export function ehArquivoVarrido(nome) {
  if (nome.endsWith('.min.js') || nome.endsWith('.map')) return false;
  if (NOMES_EXATOS.has(nome)) return true;
  return EXTENSOES.some((ext) => nome.endsWith(ext));
}

/** Lista recursivamente os arquivos varridos a partir de `dir`. */
export function listarArquivos(dir) {
  const arquivos = [];
  const percorrer = (atual) => {
    for (const entrada of readdirSync(atual, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (IGNORAR.has(entrada.name)) continue;
      const caminho = path.join(atual, entrada.name);
      if (entrada.isDirectory()) percorrer(caminho);
      else if (entrada.isFile() && ehArquivoVarrido(entrada.name)) arquivos.push(caminho);
    }
  };
  percorrer(dir);
  return arquivos;
}

/** Extensoes que sao container zip (o texto esta comprimido dentro). */
const CONTAINERS_ZIP = ['.docx', '.xlsx', '.pptx', '.odt', '.ods', '.odp'];

const ASSINATURA_EOCD = 0x06054b50;
const ASSINATURA_CENTRAL = 0x02014b50;
const ASSINATURA_LOCAL = 0x04034b50;

/**
 * Le as entradas textuais de um container zip do Office e devolve `{ entrada, texto }[]`.
 *
 * MOTIVO (13/12/2026): `varrer` pulava todo `.docx` com o comentario "o formato textual ja
 * cobre os casos". Falso: o `.docx` que vazou a credencial em 28/11 tinha o segredo dentro do
 * zip, invisivel para qualquer leitura utf-8. Um `.docx` novo com `sk_prod_` passaria na CI.
 *
 * Puro `node:zlib`: nao depende de `unzip` estar instalado na maquina nem na CI.
 * Falha de leitura (zip corrompido) devolve lista vazia — quem chama decide o que fazer.
 */
export function lerZipTexto(buffer) {
  const entradas = [];
  // O EOCD fica no fim, depois de um comentario de ate 65535 bytes.
  let eocd = -1;
  const limite = Math.max(0, buffer.length - 65557);
  for (let i = buffer.length - 22; i >= limite; i -= 1) {
    if (buffer.readUInt32LE(i) === ASSINATURA_EOCD) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) return entradas;

  const total = buffer.readUInt16LE(eocd + 10);
  let cursor = buffer.readUInt32LE(eocd + 16);
  for (let n = 0; n < total; n += 1) {
    if (cursor + 46 > buffer.length || buffer.readUInt32LE(cursor) !== ASSINATURA_CENTRAL) break;
    const metodo = buffer.readUInt16LE(cursor + 10);
    const tamanhoComprimido = buffer.readUInt32LE(cursor + 20);
    const tamanhoNome = buffer.readUInt16LE(cursor + 28);
    const tamanhoExtra = buffer.readUInt16LE(cursor + 30);
    const tamanhoComentario = buffer.readUInt16LE(cursor + 32);
    const offsetLocal = buffer.readUInt32LE(cursor + 42);
    const nome = buffer.toString('utf8', cursor + 46, cursor + 46 + tamanhoNome);

    const valeLer = /\.(xml|rels)$/iu.test(nome) || nome === '[Content_Types].xml';
    if (valeLer && offsetLocal + 30 <= buffer.length && buffer.readUInt32LE(offsetLocal) === ASSINATURA_LOCAL) {
      const inicioDados = offsetLocal + 30 + buffer.readUInt16LE(offsetLocal + 26) + buffer.readUInt16LE(offsetLocal + 28);
      const bruto = buffer.subarray(inicioDados, inicioDados + tamanhoComprimido);
      try {
        const texto = metodo === 0 ? bruto.toString('utf8') : inflateRawSync(bruto).toString('utf8');
        entradas.push({ entrada: nome, texto });
      } catch {
        // entrada ilegivel: o resto do zip ainda e util
      }
    }
    cursor += 46 + tamanhoNome + tamanhoExtra + tamanhoComentario;
  }
  return entradas;
}

/** Procura os formatos de credencial em um texto; devolve linhas (1-based) e nomes de formato. */
export function detectar(texto) {
  const achados = [];
  texto.split(/\r?\n/u).forEach((linha, indice) => {
    for (const formato of FORMATOS) {
      if (formato.re.test(linha)) achados.push({ linha: indice + 1, formato: formato.nome });
    }
  });
  return achados;
}

/** Varre a arvore e devolve as violacoes no formato `arquivo:linha — formato`. */
export function varrer(raiz) {
  const violacoes = [];
  for (const arquivo of listarArquivos(raiz)) {
    const relativo = path.relative(raiz, arquivo);
    const ehContainerZip = CONTAINERS_ZIP.some((ext) => arquivo.toLowerCase().endsWith(ext));
    if (ehContainerZip) {
      // O texto esta comprimido dentro do zip: ler como utf-8 nao acharia nada.
      let entradas;
      try {
        entradas = lerZipTexto(readFileSync(arquivo));
      } catch {
        continue;
      }
      for (const { entrada, texto } of entradas) {
        for (const achado of detectar(texto)) {
          violacoes.push(`${relativo}:${entrada}:${achado.linha} — ${achado.formato}`);
        }
      }
      continue;
    }
    let conteudo;
    try {
      conteudo = readFileSync(arquivo, 'utf8');
    } catch {
      continue;
    }
    for (const achado of detectar(conteudo)) {
      violacoes.push(`${relativo}:${achado.linha} — ${achado.formato}`);
    }
  }
  return violacoes;
}

export function main(argv = process.argv.slice(2), root = process.cwd()) {
  let raiz = root;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--root') raiz = path.resolve(argv[++i] ?? '');
    else {
      console.error(`ERRO: argumento desconhecido: ${argv[i]}`);
      return 2;
    }
  }
  if (!statSync(raiz).isDirectory()) {
    console.error(`ERRO: ${raiz} nao e diretorio.`);
    return 2;
  }
  const violacoes = varrer(raiz);
  if (violacoes.length > 0) {
    console.error('VIOLACAO: credencial de producao em arquivo versionado\n');
    for (const v of violacoes) console.error(` - ${v}`);
    console.error(
      `\n${violacoes.length} ocorrencia(s). Use variavel de ambiente/expressao n8n (ex.: {{ $env.LALAMOVE_API_KEY }})` +
        ' e rotacione o valor no provedor: ele ja esteve publico.',
    );
    return 1;
  }
  console.log('OK: nenhuma credencial de producao em arquivo versionado.');
  return 0;
}

if (process.argv[1] && import.meta.url === new URL(`file://${path.resolve(process.argv[1])}`).href) {
  process.exit(main());
}