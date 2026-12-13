import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { detectar, ehArquivoVarrido, lerZipTexto, varrer } from './check-repo-secrets.mjs';

// Valor sintetico: nao e credencial real, so casa o formato `sk_prod_`.
const FALSO = 'sk_prod_' + 'A'.repeat(24);

function comArvore(criar) {
  const raiz = mkdtempSync(path.join(tmpdir(), 'repo-secrets-'));
  try {
    for (const [relativo, conteudo] of Object.entries(criar)) {
      const destino = path.join(raiz, relativo);
      mkdirSync(path.dirname(destino), { recursive: true });
      writeFileSync(destino, conteudo);
    }
    return varrer(raiz);
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
}

/**
 * Monta um zip minimo (local header + central directory + EOCD) para os arquivos dados.
 * CRC fica zerado: `lerZipTexto` nao valida CRC, e o objetivo do teste e a leitura das
 * entradas comprimidas, nao a conformidade do escritor.
 */
function zipar(arquivos) {
  const locais = [];
  const centrais = [];
  let offset = 0;
  for (const [nome, conteudo] of Object.entries(arquivos)) {
    const nomeBuf = Buffer.from(nome, 'utf8');
    const dados = deflateRawSync(Buffer.from(conteudo, 'utf8'));
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(8, 8); // metodo = deflate
    local.writeUInt32LE(dados.length, 18);
    local.writeUInt32LE(Buffer.byteLength(conteudo), 22);
    local.writeUInt16LE(nomeBuf.length, 26);
    locais.push(local, nomeBuf, dados);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(dados.length, 20);
    central.writeUInt32LE(Buffer.byteLength(conteudo), 24);
    central.writeUInt16LE(nomeBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    centrais.push(central, nomeBuf);

    offset += 30 + nomeBuf.length + dados.length;
  }
  const centralBuf = Buffer.concat(centrais);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(Object.keys(arquivos).length, 8);
  eocd.writeUInt16LE(Object.keys(arquivos).length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...locais, centralBuf, eocd]);
}

test('detecta o formato em qualquer texto', () => {
  assert.equal(detectar(`chave: ${FALSO}`).length, 1);
  assert.equal(detectar('sem credencial nenhuma').length, 0);
});

// Etapa 002: `.txt` e `.toml` estavam versionados no repo e nao eram lidos —
// um segredo ali passava com a CI verde.
test('varre as extensoes que antes ficavam de fora', () => {
  for (const nome of ['nota.txt', 'credenciais.toml', 'saida.csv', 'app.properties', '.env', '.env.production', 'deploy.ps1']) {
    assert.equal(ehArquivoVarrido(nome), true, nome);
  }
  assert.equal(ehArquivoVarrido('bundle.min.js'), false);
  assert.equal(ehArquivoVarrido('mapa.js.map'), false);
});

test('acusa credencial em .txt e .toml', () => {
  const violacoes = comArvore({
    'nota.txt': `api_key = ${FALSO}\n`,
    'config/app.toml': `secret = "${FALSO}"\n`,
  });
  assert.equal(violacoes.length, 2);
  assert.ok(violacoes.some((v) => v.startsWith('nota.txt')));
  assert.ok(violacoes.some((v) => v.startsWith(path.join('config', 'app.toml'))));
});

test('aponta arquivo e linha sem revelar o valor', () => {
  const violacoes = comArvore({ 'a/b.txt': `linha 1\nlinha 2\nchave ${FALSO}\n` });
  assert.deepEqual(violacoes.map((v) => v.split(' — ')[0]), [path.join('a', 'b.txt') + ':3']);
  assert.ok(!violacoes.join(' ').includes(FALSO));
});

test('arvore limpa nao gera violacao', () => {
  assert.deepEqual(comArvore({ 'README.md': 'sem segredo', 'src/a.ts': 'export const x = 1;' }), []);
});

test('acusa credencial dentro de .docx (texto comprimido no zip)', () => {
  const docx = zipar({
    '[Content_Types].xml': '<?xml version="1.0"?><Types/>',
    'word/document.xml': `<w:t>api_key ${FALSO}</w:t>`,
  });
  const violacoes = comArvore({ 'docs/manual.docx': docx });
  assert.equal(violacoes.length, 1);
  assert.ok(violacoes[0].startsWith(path.join('docs', 'manual.docx') + ':word/document.xml:1'), violacoes[0]);
  assert.ok(!violacoes.join(' ').includes(FALSO));
});

test('acusa credencial dentro de .xlsx e .pptx', () => {
  const planilha = zipar({ 'xl/sharedStrings.xml': `<t>${FALSO}</t>` });
  const slides = zipar({ 'ppt/slides/slide1.xml': `<a:t>${FALSO}</a:t>` });
  const violacoes = comArvore({ 'a.xlsx': planilha, 'b.pptx': slides });
  assert.equal(violacoes.length, 2);
});

test('docx sem credencial e zip corrompido nao geram violacao', () => {
  const limpo = zipar({ 'word/document.xml': '<w:t>texto normal</w:t>' });
  assert.deepEqual(comArvore({ 'ok.docx': limpo, 'quebrado.docx': Buffer.from('PK\x03\x04lixo') }), []);
});

test('lerZipTexto devolve as entradas textuais do zip', () => {
  const entradas = lerZipTexto(zipar({ 'word/document.xml': '<w:t>x</w:t>', 'word/media/imagem.png': 'binario' }));
  assert.deepEqual(entradas.map((e) => e.entrada), ['word/document.xml']);
});
