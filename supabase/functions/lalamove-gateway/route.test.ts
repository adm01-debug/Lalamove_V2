import { assertEquals, assertExists } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { isUnsupported, localBodyFor, routeAction, translateParams } from './route.ts';

// Toda ação exposta por src/lib/lalamove-api.ts tem que ter destino.
const ACOES_DO_CLIENTE = [
  'status', 'test',
  'cities', 'quote', 'order_create', 'order_get', 'order_cancel', 'order_priority',
  'driver_location', 'v3',
  'user', 'wallet', 'wallet_flow_list', 'vehicles', 'service_areas', 'uapi',
  'refresh_token', 'update_uapi_token', 'update_v3_keys',
];

// Ações expostas por src/lib/uapi-proxy.ts (uapi.getOrders/call/updateToken) —
// caíam em default:null (400 genérico) por não estarem no switch acima.
const ACOES_DO_UAPI_PROXY = ['orders', 'call', 'update_token'];

Deno.test('nenhuma ação do cliente cai em 400 por ser desconhecida', () => {
  for (const action of [...ACOES_DO_CLIENTE, ...ACOES_DO_UAPI_PROXY]) {
    const r = routeAction('unified', action);
    assertExists(r, `ação sem destino: ${action}`);
  }
});

Deno.test('uapi.getStatus ("status") vai para lalamove-uapi status, não para cities', () => {
  const r = routeAction('unified', 'status');
  if (isUnsupported(r) || r === null) throw new Error('status deveria rotear');
  assertEquals(r.fn, 'lalamove-uapi');
  assertEquals(r.action, 'status');
});

Deno.test('testConnection ("test") continua usando cities do lalamove-api', () => {
  const r = routeAction('unified', 'test');
  if (isUnsupported(r) || r === null) throw new Error('test deveria rotear');
  assertEquals(r.fn, 'lalamove-api');
  assertEquals(r.action, 'cities');
});

Deno.test('uapi.getOrders ("orders") vai para lalamove-uapi list-orders', () => {
  const r = routeAction('unified', 'orders');
  if (isUnsupported(r) || r === null) throw new Error('orders deveria rotear');
  assertEquals(r.fn, 'lalamove-uapi');
  assertEquals(r.action, 'list-orders');
});

Deno.test('uapi.call ("call") responde 501 — a edge não tem passagem genérica', () => {
  const r = routeAction('unified', 'call');
  if (!isUnsupported(r)) throw new Error('call deveria ser unsupported');
  assertEquals(r.reason.length > 20, true);
});

Deno.test('uapi.updateToken ("update_token") vai para a rota sancionada da sessão UAPI', () => {
  const r = routeAction('unified', 'update_token');
  if (isUnsupported(r) || r === null) throw new Error('update_token deveria rotear');
  assertEquals(r.fn, 'lalamove-uapi');
  assertEquals(r.action, 'set-token');
});

Deno.test('ações da API v3 vão para lalamove-api', () => {
  const casos: Array<[string, string]> = [
    ['cities', 'cities'],
    ['quote', 'quotation'],
    ['order_create', 'order'],
    ['order_get', 'get-order'],
    ['order_cancel', 'cancel'],
    ['order_priority', 'priority-fee'],
    ['driver_location', 'get-driver'],
  ];
  for (const [entrada, esperado] of casos) {
    const r = routeAction('unified', entrada);
    if (isUnsupported(r) || r === null) throw new Error(`${entrada} deveria rotear`);
    assertEquals(r.fn, 'lalamove-api');
    assertEquals(r.action, esperado);
  }
});

Deno.test('ações da UAPI vão para lalamove-uapi', () => {
  const casos: Array<[string, string]> = [
    ['wallet', 'wallet-balance'],
    ['wallet_flow_list', 'wallet-transactions'],
    ['refresh_token', 'refresh-token'],
  ];
  for (const [entrada, esperado] of casos) {
    const r = routeAction('unified', entrada);
    if (isUnsupported(r) || r === null) throw new Error(`${entrada} deveria rotear`);
    assertEquals(r.fn, 'lalamove-uapi');
    assertEquals(r.action, esperado);
  }
});

Deno.test('conta e cidade usam a API v3, que e rota ativa do gateway', () => {
  // user-info/city-info saíram da lalamove-uapi no #1414 (o servidor não
  // escreve mais pela UAPI). O gateway seguia roteando `user`, `vehicles` e
  // `service_areas` para lá, então Usuário/Veículos/Áreas de
  // /settings/lalamove respondiam "Invalid action".
  const casos: Array<[string, string]> = [
    ['user', 'user-info'],
    ['vehicles', 'city-info'],
    ['service_areas', 'city-info'],
  ];
  for (const [entrada, esperado] of casos) {
    const r = routeAction('unified', entrada);
    if (isUnsupported(r) || r === null) throw new Error(`${entrada} deveria rotear`);
    assertEquals(r.fn, 'lalamove-api');
    assertEquals(r.action, esperado);
  }
});

Deno.test('passagem generica e chaves v3 respondem 501 com motivo', () => {
  for (const action of ['v3', 'uapi', 'update_v3_keys']) {
    const r = routeAction('unified', action);
    if (!isUnsupported(r)) throw new Error(`${action} deveria ser unsupported`);
    assertEquals(r.reason.length > 20, true);
  }
});

Deno.test('sessao UAPI e gravavel pela rota sancionada (lalamove-uapi set-token)', () => {
  for (const action of ['update_uapi_token', 'update_token']) {
    const r = routeAction('unified', action);
    if (isUnsupported(r) || r === null) throw new Error(`${action} deveria rotear`);
    assertEquals(r.fn, 'lalamove-uapi');
    assertEquals(r.action, 'set-token');
    assertEquals(r.passBody, true);
  }
});

Deno.test('motivo do 501 nao vaza nome de secret', () => {
  for (const action of ['update_v3_keys']) {
    const r = routeAction('unified', action);
    if (!isUnsupported(r)) throw new Error('deveria ser unsupported');
    assertEquals(/LALAMOVE_API_SECRET|sbp_|service_role/.test(r.reason), false);
  }
});

Deno.test('ação desconhecida devolve null (vira 400, não 500)', () => {
  assertEquals(routeAction('unified', 'nao_existe'), null);
  assertEquals(routeAction('uapi', ''), null);
});

Deno.test('params em snake_case viram camelCase para as edges', () => {
  assertEquals(
    translateParams({ order_id: 'O1', driver_id: 'D2', page: '3' }),
    { orderId: 'O1', driverId: 'D2', page: '3' },
  );
});

Deno.test('translateParams ignora valor não-string e não inventa chave', () => {
  const entrada = { order_id: 'O1', ruim: 42 } as unknown as Record<string, string>;
  assertEquals(translateParams(entrada), { orderId: 'O1' });
  assertEquals(translateParams(), {});
});

Deno.test('params reservados (action, key) são descartados: o chamador não troca a ação roteada', () => {
  // Etapa 051: sem este filtro, `{"action":"cities","params":{"action":"set-webhook"}}`
  // fazia a telemetria registrar `cities` e a URL final chamar `set-webhook`.
  assertEquals(
    translateParams({ action: 'set-webhook', key: 'outra-chave', page: '2' }),
    { page: '2' },
  );
  assertEquals(translateParams({ action: 'cities' }).action, undefined);
});

Deno.test('alias também não escapa do filtro de reservados', () => {
  // Um alias apontando para nome reservado também precisa ser bloqueado.
  const entrada = { action: 'x', order_id: 'O1' };
  const saida = translateParams(entrada);
  assertEquals(saida, { orderId: 'O1' });
  assertEquals(Object.keys(saida).includes('action'), false);
});

Deno.test('target uapi também resolve as ações v3 (o front manda tudo como unified)', () => {
  const r = routeAction('uapi', 'cities');
  if (isUnsupported(r) || r === null) throw new Error('deveria rotear');
  assertEquals(r.fn, 'lalamove-api');
});

Deno.test('list-orders recebe limit e last_id no corpo, não page_no/page_size', () => {
  assertEquals(localBodyFor('list-orders', { size: '20', last_id: 'abc-123' }), {
    limit: 20,
    last_id: 'abc-123',
  });
  assertEquals(localBodyFor('list-orders', { page: '2', size: '20', cursor: 'cur-1' }), {
    limit: 20,
    last_id: 'cur-1',
  });
  assertEquals(localBodyFor('list-orders', { size: '10' }), { limit: 10 });
});

Deno.test('list-orders sem cursor nem size não inventa corpo', () => {
  assertEquals(localBodyFor('list-orders', { page: '2' }), undefined);
  assertEquals(localBodyFor('list-orders', {}), undefined);
});

Deno.test('demais ações da UAPI continuam com page_no/page_size', () => {
  assertEquals(localBodyFor('wallet-transactions', { page: '3', size: '25' }), {
    page_no: 3,
    page_size: 25,
  });
});

// Item 698 (AI-12.1-reqid): `x-request-id` do cliente so vale se for UUID —
// texto livre nao pode virar header devolvido nem linha de log.
const FONTE_GATEWAY = await Deno.readTextFile(new URL('./index.ts', import.meta.url));
const UUID = '123e4567-e89b-42d3-a456-426614174000';

function carregarAceitadorRequestId(): (raw: string | null | undefined) => string | undefined {
  const inicio = FONTE_GATEWAY.indexOf('function acceptRequestId');
  assertExists(inicio > -1 ? inicio : undefined, 'acceptRequestId sumiu do gateway');
  const fim = FONTE_GATEWAY.indexOf('\n}', inicio!);
  const corpo = FONTE_GATEWAY
    .slice(inicio, fim + 2)
    .replace(/: string \| null \| undefined/g, '')
    .replace(/\): string \| undefined \{/, ') {');
  return new Function(`${corpo}\nreturn acceptRequestId;`)() as (
    raw: string | null | undefined,
  ) => string | undefined;
}

Deno.test('gateway valida o x-request-id do cliente contra UUID', () => {
  assertEquals(
    FONTE_GATEWAY.includes("acceptRequestId(req.headers.get('x-request-id')) ?? crypto.randomUUID()"),
    true,
  );
});

Deno.test('x-request-id: UUID e aceito, texto livre e descartado', () => {
  const aceitar = carregarAceitadorRequestId();
  assertEquals(aceitar(UUID), UUID);
  assertEquals(aceitar(`  ${UUID.toUpperCase()}  `), UUID.toUpperCase());
  assertEquals(aceitar(null), undefined);
  assertEquals(aceitar(''), undefined);
  assertEquals(aceitar('abc'), undefined);
  assertEquals(aceitar("'; DROP TABLE orders; --"), undefined);
  assertEquals(aceitar('123e4567-e89b-42d3-a456-42661417400'), undefined);
});
