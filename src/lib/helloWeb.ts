/**
 * Links para o Hello V3, a central de chamadas do ecossistema.
 *
 * O telefone do motorista e o do fornecedor só apareciam como texto na tela do
 * pedido: para falar, o operador copiava o número e discava do próprio celular.
 * A chamada saía de um aparelho pessoal, sem gravação, sem fila e sem nada
 * registrado no sistema. Apontando para o Hello, a ligação sai pela central da
 * empresa, com gravação e histórico.
 *
 * Rota do Hello: `/calls?tel=<numero>&origem=lalamove&ref=<id>&nome=<nome>`
 * (Hello_V3, src/hooks/useDeepLinkTelefone.ts). O Hello preenche o softphone e
 * espera o clique em Ligar — nunca disca sozinho.
 *
 * Este módulo não valida telefone: quem chama é `toChamadaUrl` (`lib/phone.ts`),
 * que já roda `validateBrazilianPhone`. A separação é a mesma de `zappWeb.ts`,
 * e evita ciclo de import entre os dois arquivos.
 */

/**
 * Endereço do Hello em produção (`https://hello-v3.vercel.app` responde 200).
 * `VITE_HELLO_URL` sobrepõe (homologação ou domínio próprio).
 */
const HELLO_URL_PADRAO = 'https://hello-v3.vercel.app';

export function helloBaseUrl(): string {
  const configurado = String(import.meta.env?.VITE_HELLO_URL ?? '').trim();
  return (configurado || HELLO_URL_PADRAO).replace(/\/+$/, '');
}

/**
 * URL que abre a central do Hello com o telefone preenchido.
 *
 * `e164` entra como veio de `validateBrazilianPhone` (`+5511987654321`); aqui só
 * os dígitos seguem na query, que é a chave usada pelo Hello. `ref` identifica o
 * pedido de origem no Lalamove e `nome` rotula o contato no softphone.
 */
export function toHelloChamadaUrl(
  e164: string,
  opcoes: { ref?: string | null; nome?: string | null } = {},
): string | null {
  const numero = e164.replace(/\D/g, '');
  if (!numero) return null;
  const params = new URLSearchParams({ tel: numero, origem: 'lalamove' });
  if (opcoes.ref) params.set('ref', opcoes.ref);
  if (opcoes.nome) params.set('nome', opcoes.nome);
  return `${helloBaseUrl()}/calls?${params.toString()}`;
}
