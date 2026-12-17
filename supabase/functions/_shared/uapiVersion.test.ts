import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { appRevision, appVersion } from './uapiVersion.ts';

/**
 * Item 556: a versao do portal UAPI estava fixa em 5.37.0 em dois arquivos e
 * agora vem de uma fonte unica (`_shared/uapiVersion.ts`), com a env
 * `LALAMOVE_APP_VERSION` como escape valve. Estes testes travam o formato.
 */
Deno.test('revision tem 5 digitos no formato MAJOR.MINOR.PATCH do portal', () => {
  assertEquals(appRevision('5.37.0'), '53700');
  assertEquals(appRevision('5.79.1'), '57901');
  assertEquals(appRevision('5.79.10'), '57910');
  assertEquals(appRevision('6.0.0'), '60000');
});

Deno.test('revision acompanha a versao corrente', () => {
  assertEquals(appRevision(), appRevision(appVersion()));
  assertEquals(appRevision().length, 5);
});

Deno.test('versao corrente nao voltou para a antiga 5.37.0', () => {
  // guarda do item 556: se alguem regredir o valor, o teste avisa
  assertEquals(appVersion() === '5.37.0', false);
});