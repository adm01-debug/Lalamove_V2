/**
 * Links para o Zapp Web V2, o sistema de atendimento do ecossistema.
 *
 * Os botões de WhatsApp (falar com o motorista no mapa, avisar os contatos de
 * coleta em lote) abriam `https://wa.me/...`: a conversa ia para o WhatsApp
 * pessoal do operador. O histórico com o motorista ficava no celular dele,
 * ninguém mais via, e a mensagem de coleta saía de um número particular.
 * Apontando para o Zapp, a conversa acontece no número da empresa e fica
 * registrada.
 *
 * Rota do Zapp: `?view=inbox&telefone=<numero>&texto=<mensagem>`
 * (Zapp_Web_V2, src/hooks/system/useDeepLinkTelefone.ts).
 */

/**
 * Endereço do Zapp em produção. `zapp-web-v2.vercel.app` responde 503
 * `DEPLOYMENT_PAUSED`: o domínio vivo é `app.zappweb.app.br`, que serve o
 * receptor do deep link (`assets/Index-*.js`, com `get('telefone')`).
 * `VITE_ZAPP_URL` sobrepõe.
 */
const ZAPP_URL_PADRAO = 'https://app.zappweb.app.br';

/** Teto do texto na URL; o Zapp também corta em 2000. */
const TEXTO_MAX = 2000;

export function zappBaseUrl(): string {
  const configurado = String(import.meta.env?.VITE_ZAPP_URL ?? '').trim();
  return (configurado || ZAPP_URL_PADRAO).replace(/\/+$/, '');
}

/**
 * URL que abre no Zapp a conversa do telefone, com a mensagem já no input.
 *
 * O telefone passa pela validação que já existe no projeto
 * (`validateBrazilianPhone`): a chave do Zapp é o E.164 sem o `+`, que é
 * exatamente o formato de `contacts.phone` lá. `null` quando o número não é um
 * celular brasileiro válido — quem chama avisa em vez de abrir link quebrado.
 */
export function toZappConversaUrl(
  e164: string,
  opcoes: { texto?: string | null; ref?: string | null } = {},
): string | null {
  const numero = e164.replace(/\D/g, '');
  if (!numero) return null;
  const params = new URLSearchParams({ view: 'inbox', telefone: numero, origem: 'lalamove' });
  if (opcoes.ref) params.set('ref', opcoes.ref);
  const texto = (opcoes.texto ?? '').trim();
  if (texto) params.set('texto', texto.slice(0, TEXTO_MAX));
  return `${zappBaseUrl()}/?${params.toString()}`;
}
