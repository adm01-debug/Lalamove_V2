import { expect, type ConsoleMessage, type Page } from '@playwright/test';

/**
 * Ruido que nao vem do app: os specs rodam com sessao sintetica e uma URL de
 * Supabase ficticia, entao Realtime (WebSocket) e edge functions nao existem e
 * o navegador loga falha de rede. Erro de console de verdade (excecao de
 * render, prop invalida) continua reprovando.
 */
const RUIDO_DE_REDE = [
  /websocket/i,
  /err_name_not_resolved/i,
  /net::err_/i,
  /failed to load resource/i,
  /failed to fetch/i,
  /functionsfetcherror/i,
  /device check/i,
  /supabase/i,
];

export function ehRuidoDeRede(mensagem: string): boolean {
  return RUIDO_DE_REDE.some((padrao) => padrao.test(mensagem));
}

/** Junta `console.error`, `console.warn` de React e erros nao tratados da pagina. */
export function coletarErrosDeConsole(page: Page): string[] {
  const erros: string[] = [];
  const registrar = (texto: string) => {
    if (!ehRuidoDeRede(texto)) erros.push(texto);
  };
  page.on('console', (msg: ConsoleMessage) => {
    if (msg.type() === 'error' || msg.type() === 'warning') registrar(msg.text());
  });
  page.on('pageerror', (erro) => registrar(erro.message));
  return erros;
}

/** Falha se sobrar erro de aplicacao (ignora ruido de rede explicado acima). */
export function conferirSemErroDeConsole(erros: string[]): void {
  expect(erros, `erros de console:\n${erros.join('\n')}`).toEqual([]);
}
