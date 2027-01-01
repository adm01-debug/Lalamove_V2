import { Page, expect, test } from '@playwright/test';
import { getInjectedSession, restoreSession } from './auth';

/**
 * Abertura de uma rota de negócio para os specs de fluxo (etapa 186).
 *
 * Os fluxos de UI (abrir diálogo, validar formulário, ler CSV, abrir paleta,
 * trocar tema) não precisam de dados reais. Para rodarem de forma determinística
 * em qualquer ambiente — inclusive CI sem conta de teste — a página sobe com:
 *   - sessão sintética, quando o ambiente não injeta `LOVABLE_BROWSER_SUPABASE_*`;
 *   - permissões liberadas por fixture (`user_roles` / `get_user_permissions`);
 *   - tabelas de leitura respondendo lista vazia.
 *
 * Nenhuma escrita acontece: nenhum POST/PATCH/DELETE é liberado por estas rotas.
 */

const REF_PROJETO_PADRAO = 'iecgydonctmabiijadsf';
const USUARIO_FIXTURE = '00000000-0000-4000-8000-000000000001';

const TABELAS_VAZIAS = [
  'driver_approval_queue',
  'lalamove_orders',
  'alert_configurations',
  'permissions',
  'role_permissions',
  'drivers',
  'notification_messages',
  'lalamove_status_history',
];

function sessaoSintetica(): { storageKey: string; sessionJson: string } {
  const expiraEm = Math.floor(Date.now() / 1000) + 7200;
  const payload = {
    sub: USUARIO_FIXTURE,
    role: 'authenticated',
    aud: 'authenticated',
    email: 'fluxo-e2e@exemplo.test',
    exp: expiraEm,
    iat: expiraEm - 7200,
  };
  const base64url = (valor: object) =>
    Buffer.from(JSON.stringify(valor)).toString('base64url');
  const sessao = {
    access_token: `${base64url({ alg: 'HS256', typ: 'JWT' })}.${base64url(payload)}.fixture`,
    token_type: 'bearer',
    expires_in: 7200,
    expires_at: expiraEm,
    refresh_token: 'fixture',
    user: {
      id: payload.sub,
      aud: 'authenticated',
      role: 'authenticated',
      email: payload.email,
      app_metadata: { provider: 'email', providers: ['email'] },
      user_metadata: {},
      created_at: '2026-01-01T00:00:00.000Z',
    },
  };
  return {
    storageKey: `sb-${process.env.VITE_SUPABASE_PROJECT_ID ?? REF_PROJETO_PADRAO}-auth-token`,
    sessionJson: JSON.stringify(sessao),
  };
}

/** Linhas devolvidas por tabela nas fixtures. Tabela ausente continua vazia. */
export type LinhasFixture = Record<string, unknown[]>;

/** Papel concedido pela fixture de `user_roles` (etapa 186). */
export type PapelSintetico = 'admin' | 'manager' | 'operator' | 'viewer';

/** `?select=id` pede so a contagem: devolve as linhas com apenas o id. */
function soIds(corpo: unknown[]): unknown[] {
  return corpo.map((linha) => {
    const id = (linha as { id?: unknown }).id;
    return id === undefined ? {} : { id };
  });
}

async function instalarFixtures(
  page: Page,
  linhas: LinhasFixture = {},
  papel: PapelSintetico = 'admin',
): Promise<void> {
  // Rede de seguranca: o host do Supabase e ficticio nos specs, entao qualquer
  // leitura nao prevista nas fixtures abaixo falharia por DNS e derrubaria a
  // tela no timeout de carregamento. Registrado primeiro para que as rotas
  // especificas (registradas depois) tenham prioridade.
  await page.route(/\/rest\/v1\//, (rota) => {
    if (rota.request().method() !== 'GET' && rota.request().method() !== 'HEAD') return rota.continue();
    return rota.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'content-range': '0-0/0', 'access-control-expose-headers': 'content-range' },
      body: '[]',
    });
  });
  await page.route(/\/rest\/v1\/rpc\/get_user_permissions/, (rota) =>
    rota.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
  );
  // RPCs de agregados sao POST: respondidas como "funcao ausente", a tela calcula
  // a partir das tabelas das fixtures.
  await page.route(
    /\/rest\/v1\/rpc\/(get_metricas_de_entrega|get_entregas_por_motorista|get_mapa_de_calor_de_entregas)(\?|$)/,
    (rota) =>
      rota.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({ code: 'PGRST202', message: 'Funcao ausente' }),
      }),
  );
  // Sem papel o ProtectedRoute cai em /unauthorized: a fixture precisa conceder
  // o papel que a rota exige (admin passa em todas as rotas do app).
  await page.route(/\/rest\/v1\/user_roles(\?|$)/, (rota) =>
    rota.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        { user_id: USUARIO_FIXTURE, role: papel, is_active: true, expires_at: null },
      ]),
    }),
  );
  // RPC de telemetria: e `POST` (a rede de seguranca acima so cobre GET/HEAD) e
  // o app chama a cada navegacao com a rede real do Supabase no CI — dezenas de
  // requests por segundo que atrasam o `load` e vazam para o console
  // ("[nav-telemetry] lote descartado"). O evento nao e o objeto destes specs.
  await page.route(/\/rest\/v1\/rpc\/registrar_eventos_navegacao/, (rota) =>
    rota.fulfill({ status: 204, contentType: 'application/json', body: '' }),
  );
  // Item 796: a leitura de pedido do app sai de `orders_operator_view`, nao de
  // `lalamove_orders`. Sem esta rota a rede de seguranca acima responde lista
  // vazia, o detalhe `?pedido=<id>` conclui "nao encontrado" e o modal nunca abre.
  await page.route(/\/rest\/v1\/orders_operator_view(\?|$)/, (rota) => {
    const objetoUnico = (rota.request().headers()['accept'] ?? '').includes('vnd.pgrst.object');
    const corpo = linhas['lalamove_orders'] ?? [];
    if (objetoUnico && corpo.length === 0) {
      return rota.fulfill({
        status: 406,
        contentType: 'application/json',
        headers: { 'content-range': '*/0', 'content-profile': 'public' },
        body: JSON.stringify({ code: 'PGRST116', message: 'Nenhuma linha encontrada' }),
      });
    }
    const faixa = corpo.length === 0 ? '0-0/0' : `0-${corpo.length - 1}/${corpo.length}`;
    return rota.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: {
        'content-range': faixa,
        'content-profile': 'public',
        'access-control-expose-headers': 'content-range, content-profile',
      },
      body: JSON.stringify(objetoUnico ? corpo[0] : corpo),
    });
  });
  // Mesma razão para a configuração de alerta: a tela lê de `alert_configurations_operator_view`
  // depois que a tabela fechou para leitura (20270110023000).
  await page.route(/\/rest\/v1\/alert_configurations_operator_view(\?|$)/, (rota) => {
    const corpo = linhas['alert_configurations'] ?? [];
    const faixa = corpo.length === 0 ? '0-0/0' : `0-${corpo.length - 1}/${corpo.length}`;
    return rota.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: {
        'content-range': faixa,
        'content-profile': 'public',
        'access-control-expose-headers': 'content-range, content-profile',
      },
      body: JSON.stringify(corpo),
    });
  });
  // Item 547: tabela extra pedida pela fixture (ex.: notification_messages,
  // lalamove_status_history) tambem responde o corpo da fixture.
  const tabelas = Array.from(new Set([...TABELAS_VAZIAS, ...Object.keys(linhas)]));
  const regexTabelas = new RegExp(`/rest/v1/(${tabelas.join('|')})(\\?|$)`);
  await page.route(regexTabelas, (rota) => {
    const tabela = rota.request().url().match(/\/rest\/v1\/([a-z_]+)/)?.[1] ?? '';
    const corpo = linhas[tabela] ?? [];
    // `.maybeSingle()` pede o objeto unico no cabecalho Accept: o PostgREST real
    // responde 406 quando chega uma lista nesse caso.
    const objetoUnico = (rota.request().headers()['accept'] ?? '').includes('vnd.pgrst.object');
    const select = new URL(rota.request().url()).searchParams.get('select');
    const corpoResposta = select === 'id' ? soIds(corpo) : corpo;
    if (objetoUnico && corpo.length === 0) {
      return rota.fulfill({
        status: 406,
        contentType: 'application/json',
        headers: { 'content-range': '*/0', 'content-profile': 'public' },
        body: JSON.stringify({ code: 'PGRST116', message: 'Nenhuma linha encontrada' }),
      });
    }
    // `count: 'exact'` (head:true) le o total do Content-Range, nao do corpo —
    // e o postgrest-js so usa o valor quando o Content-Range chega exposto ao
    // fetch (senao o navegador esconde o cabecalho por CORS e `count` fica nulo).
    const faixa = corpo.length === 0 ? '0-0/0' : `0-${corpo.length - 1}/${corpo.length}`;
    return rota.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: {
        'content-range': faixa,
        'content-profile': 'public',
        'access-control-expose-headers': 'content-range, content-profile',
      },
      body: JSON.stringify(objetoUnico ? corpoResposta[0] : corpoResposta),
    });
  });
  await page.route(/\/auth\/v1\/user(\?|$)/, (rota) =>
    rota.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ id: USUARIO_FIXTURE, factors: [], aud: 'authenticated' }),
    }),
  );
}

/**
 * Abre a rota com sessão (real, se injetada; sintética caso contrário).
 * Devolve `false` só quando a autenticação não pode ser estabelecida.
 */
export async function abrirFluxo(
  page: Page,
  rota: string,
  linhas: LinhasFixture = {},
  papel: PapelSintetico = 'admin',
): Promise<boolean> {
  await instalarFixtures(page, linhas, papel);
  const sessao = getInjectedSession() ?? sessaoSintetica();
  await restoreSession(page, sessao);
  await page.goto(rota);
  await expect(page.getByText('Verificando autenticação...')).toHaveCount(0, { timeout: 30_000 });
  return !page.url().includes('/auth');
}

export const MOTIVO_SEM_ACESSO =
  'A rota de negócio não abriu autenticada neste ambiente (redirecionou para /auth).';

export function exigirAcesso(abriu: boolean): void {
  test.skip(!abriu, MOTIVO_SEM_ACESSO);
}
