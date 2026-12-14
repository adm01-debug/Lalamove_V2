// QA-143 (A-058): guarda de rede das edges sensiveis.
//
// `ip_whitelist`, `geo_blocks` e `blocked_ips` existiam no banco desde 2025 e
// nenhuma edge as consultava. Este modulo e o ponto unico: le o IP e o pais que
// o proxy encaminha, pergunta ao banco (`check_network_access`, migration
// 20261230120000) e devolve 403 com motivo quando a requisicao nao pode seguir.
// `blocked_ips` e o que o botao "Bloquear IP" da tela de Protecao grava: ate
// esta versao ele nao impedia requisicao nenhuma.
//
// FAIL-OPEN em falha do banco: se a RPC der erro, a requisicao passa. A guarda e
// defesa em profundidade, nao dependencia dura — derrubar o app inteiro porque a
// funcao de rede falhou seria pior que deixar uma requisicao sem essa camada. O
// erro vai para o log e o proximo chamado tenta de novo.

export type NetworkGuardReason =
  | 'OK'
  | 'COUNTRY_BLOCKED'
  | 'IP_NOT_WHITELISTED'
  | 'IP_BLOCKED'
  | 'WHITELIST_DISABLED';

export interface NetworkAccess {
  allowed: boolean;
  reason: NetworkGuardReason;
  whitelistActive: boolean;
  ipChecked: boolean;
  /** Motivo cadastrado em `blocked_ips`, quando `reason` e `IP_BLOCKED`. */
  blockedReason?: string | null;
}

// Aceita o `rpc` do supabase-js, que devolve um query builder "thenable" e nao
// um Promise literal — por isso o tipo e minimo e o `await` normaliza.
export interface NetworkGuardClient {
  rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown }>;
}

/** Cabeçalhos que trazem o IP do cliente, na ordem de confiança do proxy. */
export const IP_HEADERS = [
  'cf-connecting-ip',
  'x-vercel-forwarded-for',
  'x-real-ip',
  'x-forwarded-for',
] as const;

/** Cabeçalhos que trazem o país, ISO-3166 alfa-2. */
export const COUNTRY_HEADERS = ['cf-ipcountry', 'x-vercel-ip-country'] as const;

/**
 * Extrai o primeiro IP válido dos cabeçalhos. `x-forwarded-for` é uma lista
 * ("cliente, proxy1, proxy2"); vale o primeiro elemento, que é o cliente.
 * Devolve null quando não há IP — nunca inventa um.
 */
export function clientIp(headers: Headers): string | null {
  for (const nome of IP_HEADERS) {
    const bruto = headers.get(nome);
    if (!bruto) continue;
    const primeiro = bruto.split(',')[0]?.trim();
    if (primeiro) return primeiro;
  }
  return null;
}

/** País do cliente em maiúsculas, ou null quando o proxy não informou. */
export function clientCountry(headers: Headers): string | null {
  for (const nome of COUNTRY_HEADERS) {
    const bruto = headers.get(nome)?.trim();
    // `XX` e `T1` são valores de "desconhecido" do Cloudflare.
    if (bruto && bruto.length === 2 && bruto !== 'XX' && bruto !== 'T1') {
      return bruto.toUpperCase();
    }
  }
  return null;
}

function normalizar(data: unknown): NetworkAccess | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  if (typeof d.allowed !== 'boolean') return null;
  const reason = typeof d.reason === 'string' ? (d.reason as NetworkGuardReason) : 'OK';
  return {
    allowed: d.allowed,
    reason,
    whitelistActive: d.whitelist_active === true,
    ipChecked: d.ip_checked === true,
    blockedReason: typeof d.blocked_reason === 'string' ? d.blocked_reason : null,
  };
}

export interface NetworkGuardOptions {
  log?: (message: string, meta: Record<string, unknown>) => void;
}

/**
 * Decide se a requisição pode seguir. Nunca lança: falha de banco vira `allowed`.
 */
export async function checkNetworkAccess(
  client: NetworkGuardClient,
  headers: Headers,
  options: NetworkGuardOptions = {},
): Promise<NetworkAccess> {
  const ip = clientIp(headers);
  const country = clientCountry(headers);
  try {
    const { data, error } = await client.rpc('check_network_access', {
      p_ip: ip,
      p_country: country,
    });
    if (error) {
      options.log?.('[network-guard] RPC falhou, seguindo sem a guarda', {
        ip,
        country,
        error: error instanceof Error ? error.message : String((error as { message?: string }).message ?? error),
      });
      return { allowed: true, reason: 'OK', whitelistActive: false, ipChecked: false };
    }
    const acesso = normalizar(data);
    if (!acesso) {
      options.log?.('[network-guard] resposta inesperada, seguindo sem a guarda', { ip, country, data });
      return { allowed: true, reason: 'OK', whitelistActive: false, ipChecked: false };
    }
    if (!acesso.allowed) {
      options.log?.('[network-guard] requisicao recusada', {
        ip,
        country,
        reason: acesso.reason,
      });
      // A tela de protecao mostra "Tentativas" e "Ultima tentativa" por IP: sem
      // este registro o numero ficava em 0 para sempre. Nao bloqueia a resposta
      // (fire-and-forget) e nunca lanca: contar tentativa e telemetria.
      if (acesso.reason === 'IP_BLOCKED' && ip) {
        void Promise.resolve(
          client.rpc('record_blocked_attempt', { p_ip: ip }),
        ).catch(() => undefined);
      }
    }
    return acesso;
  } catch (err) {
    options.log?.('[network-guard] excecao na guarda, seguindo', {
      ip,
      country,
      error: err instanceof Error ? err.message : String(err),
    });
    return { allowed: true, reason: 'OK', whitelistActive: false, ipChecked: false };
  }
}

/** Mensagem para o usuario final — sem revelar a configuracao de rede interna. */
export function mensagemDeRecusa(acesso: NetworkAccess): string {
  if (acesso.reason === 'IP_BLOCKED') {
    return 'Acesso negado: este endereço de rede está bloqueado para esta operação.';
  }
  if (acesso.reason === 'COUNTRY_BLOCKED') {
    return 'Acesso negado: a região deste acesso está bloqueada para esta operação.';
  }
  return 'Acesso negado: este endereço de rede não está autorizado para esta operação.';
}
