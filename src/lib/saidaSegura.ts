/**
 * E167 — o que pode sair do sistema em arquivo ou cópia.
 * É lista do que passa, não do que barra: valor fora do formato não sai.
 */

/** Código de pedido/centro de custo (ex.: `PED-12345`). Texto digitado livre devolve ''. */
const CODIGO = /^(INT|PED|ORD|OS|NF|CC)-(\d{1,8}|[A-Z])$/;

export const codigoSeguro = (valor?: string | null): string => (valor && CODIGO.test(valor) ? valor : '');

const UF = /[-,/]\s*(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)$/;

/** Do endereço digitado só a sigla do estado, quando está no fim (CEP e país ignorados). */
export function ufDoEndereco(endereco?: string | null): string | null {
  const limpo = (endereco ?? '')
    .split(',')
    .map((p) => p.trim())
    .filter((p) => p && !/^\d{5}-?\d{3}$/.test(p) && !/^brasil$/i.test(p))
    .join(', ');
  return UF.exec(limpo)?.[1] ?? null;
}

/** Nome de bairro/cidade. Com número ou vírgula pode ser endereço inteiro: não sai. */
export const regiaoSegura = (nome?: string | null): string | null =>
  nome && nome.length <= 60 && !/[\d,]/.test(nome) ? nome : null;

const PARAMETROS_DE_TELA = ['aba', 'periodo', 'page', 'size'];

/** Link da tela sem busca nem outro parâmetro que receba texto digitado. */
export function linkSemTextoDigitado(href: string): string {
  const url = new URL(href);
  const params = new URLSearchParams();
  for (const chave of PARAMETROS_DE_TELA) {
    const valor = url.searchParams.get(chave);
    if (valor && /^[a-z0-9-]{1,32}$/.test(valor)) params.set(chave, valor);
  }
  const query = params.toString();
  return `${url.origin}${url.pathname}${query ? `?${query}` : ''}`;
}

const REGRAS_DE_CAMPO: [RegExp, RegExp][] = [
  [/^(id|orderId|quotationId|stopId|driverId)$/, /^[A-Za-z0-9_-]{1,64}$/],
  [/^(status|currency|serviceType|unit|language|market)$/, /^[A-Za-z_]{1,40}$/],
  [/^(total|base|value|balance|amount|priorityFee|totalBeforeOptimization|extraMileage|surcharge)$/, /^-?\d{1,7}$|^-?\d{1,7}\.\d{1,4}$/],
  [/^(scheduleAt|expiresAt|createdAt|updatedAt)$/, /^\d{4}-\d{2}-\d{2}$|^\d{4}-\d{2}-\d{2}T[\d:.+Z-]{1,24}$/],
];

export const OMITIDO = '[omitido]';

/** Cópia de uma resposta de API: mantém a estrutura e só os valores de identificação, situação e valor. */
export function jsonSemDadoDePessoa(dado: unknown, campo = ''): unknown {
  if (dado === null || dado === undefined || typeof dado === 'boolean') return dado;
  if (Array.isArray(dado)) return dado.map((item) => jsonSemDadoDePessoa(item, campo));
  if (typeof dado === 'object') {
    return Object.fromEntries(
      Object.entries(dado).map(([chave, valor], i) => [
        /^[A-Za-z_]\w{0,40}$/.test(chave) ? chave : `campo_${i + 1}`,
        jsonSemDadoDePessoa(valor, chave),
      ]),
    );
  }
  const texto = String(dado);
  return REGRAS_DE_CAMPO.some(([nome, formato]) => nome.test(campo) && formato.test(texto)) ? dado : OMITIDO;
}

/** Linha de pilha: termina em arquivo:linha:coluna, ou é só o nome do componente. */
const ARQUIVO_E_POSICAO = /[/.][^\s]*:\d+:\d+\)?$/;
const SO_COMPONENTE = /^at [\w$.<>]+$/;

/** Relatório de erro para copiar: sem a mensagem (pode repetir o que foi digitado), só os pontos do código. */
export function pilhaSemMensagem(pilha?: string | null): string {
  return (pilha ?? '')
    .split('\n')
    .filter((linha) => {
      const l = linha.trim();
      return SO_COMPONENTE.test(l) || (ARQUIVO_E_POSICAO.test(l) && (l.startsWith('at ') || l.includes('@')));
    })
    .join('\n')
    .replace(/\?[^:\s)]*(?=:\d+:\d+)/g, '');
}
