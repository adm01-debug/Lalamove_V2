import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

import { renderServiceWorker } from './build-service-worker.mjs';

const RAIZ = new URL('../../', import.meta.url);
const SW_FONTE = fs.readFileSync(new URL('public/sw.js', RAIZ), 'utf8');
const VALORES = {
  buildId: 'teste-item80',
  hostsExatos: ['lovableproject.com'],
  hostsSufixos: ['.lovableproject.com'],
  hostsPrefixos: ['preview--'],
};

function carregarSw() {
  const listeners = new Map();
  const mensagens = [];
  const clientes = [
    { postMessage: (msg) => mensagens.push(msg) },
    { postMessage: (msg) => mensagens.push(msg) },
  ];
  const self = {
    location: { origin: 'https://app.exemplo', hostname: 'app.exemplo' },
    addEventListener: (tipo, fn) => {
      listeners.set(tipo, [...(listeners.get(tipo) ?? []), fn]);
    },
    clients: { matchAll: async () => clientes },
    registration: {},
    skipWaiting: () => undefined,
  };
  const contexto = vm.createContext({ self, caches: {}, console });
  vm.runInContext(renderServiceWorker(SW_FONTE, VALORES), contexto);
  return { listeners, mensagens };
}

test('item 80: SW nao mantem mais handler push nem a fila morta em Cache Storage', () => {
  assert.equal(SW_FONTE.includes("addEventListener('push'"), false, 'handler push sem assinante Web Push');
  assert.equal(SW_FONTE.includes("caches.open('pending-actions')"), false, 'fila morta no Cache Storage');
  assert.equal(SW_FONTE.includes('syncPendingActions'), false, 'funcao de dreno morta');
});

test('item 80: Background Sync acorda as abas abertas para o app drenar o IndexedDB', async () => {
  const { listeners, mensagens } = carregarSw();
  const sync = listeners.get('sync');
  assert.ok(sync?.length > 0, 'handler sync precisa existir');

  let esperado;
  sync[0]({ tag: 'sync-pending-actions', waitUntil: (p) => { esperado = p; } });
  await esperado;

  assert.equal(mensagens.length, 2);
  for (const msg of mensagens) assert.equal(msg.type, 'SYNC_PENDING_ACTIONS');
});

test('item 80: sync de outro tag nao acorda a aba', async () => {
  const { listeners, mensagens } = carregarSw();
  let esperado;
  listeners.get('sync')[0]({ tag: 'outro-tag', waitUntil: (p) => { esperado = p; } });
  await esperado;
  assert.equal(mensagens.length, 0);
});

test('item 80: clique em notificacao local continua funcionando', () => {
  const { listeners } = carregarSw();
  assert.ok(listeners.get('notificationclick')?.length > 0, 'notificationclick e usado por showNotification do app');
  assert.ok(listeners.get('message')?.length > 0, 'message atende SKIP_WAITING/GET_VERSION/CLEAR_CACHE');
});

test('item 80: janela repassa SYNC_PENDING_ACTIONS e ApprovalsPage drena a fila', () => {
  const hook = fs.readFileSync(new URL('src/hooks/useServiceWorker.ts', RAIZ), 'utf8');
  const pagina = fs.readFileSync(new URL('src/pages/ApprovalsPage.tsx', RAIZ), 'utf8');
  assert.ok(hook.includes("event.data?.type === 'SYNC_PENDING_ACTIONS'"), 'hook precisa ouvir a mensagem do SW');
  assert.ok(hook.includes("CustomEvent(SYNC_PENDING_ACTIONS_EVENT)"), 'hook precisa repassar o evento para a janela');
  assert.ok(pagina.includes('SYNC_PENDING_ACTIONS_EVENT'), 'ApprovalsPage precisa escutar o evento');
  assert.ok(pagina.includes("window.addEventListener(SYNC_PENDING_ACTIONS_EVENT, drenar)"), 'listener do evento precisa chamar o dreno');
});
