import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { PAPEIS_E2E, credencialDoPapel, estadoDe, type PapelE2E } from './helpers/papeis';

/**
 * Gera um `storageState` por papel antes da suíte (etapa 185).
 *
 * Faz login direto na API de Auth do Supabase (`/auth/v1/token?grant_type=password`)
 * com a credencial de teste do papel e grava o mesmo formato que o supabase-js
 * deixa no `localStorage` do app (`sb-<ref>-auth-token`), dentro de um
 * `storageState` do Playwright. Nenhuma senha entra em spec, trace ou relatório:
 * o artefato guarda só o token da sessão de teste, e o job do CI já o redige antes
 * do upload (`scripts/ci/redigir-relatorio.mjs`).
 *
 * Sem `VITE_SUPABASE_URL`/`VITE_SUPABASE_PUBLISHABLE_KEY` ou sem credencial do
 * papel, nada é gravado: o spec correspondente se declara pulado com motivo.
 */

/**
 * Mesma origem que o `baseURL` de `playwright.config.ts`: o storageState só é
 * aplicado quando a origem bate com a URL aberta pelo teste. O default antigo
 * (`playwright://app`, um esquema fictício) fazia o Chromium descartar o
 * localStorage e a suíte autenticada rodar deslogada.
 */
const PORT = Number(process.env.E2E_PORT ?? 8080);
const BASE_URL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;

function projectRef(url: string): string | null {
  const m = /^https?:\/\/([a-z0-9]+)\.supabase\.co/i.exec(url);
  return m ? m[1] : null;
}

interface RespostaAuth {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  token_type?: string;
  user?: unknown;
  error?: string;
  error_description?: string;
}

async function criarEstado(papel: PapelE2E): Promise<boolean> {
  const url = process.env.VITE_SUPABASE_URL;
  const chave = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const credencial = credencialDoPapel(papel);
  if (!url || !chave || !credencial) {
    if (credencial) {
      console.warn(`[e2e] ${papel}: credencial presente mas Supabase não configurado — sessão não gerada`);
    }
    return false;
  }

  const ref = projectRef(url);
  if (!ref) {
    console.warn(`[e2e] ${papel}: VITE_SUPABASE_URL não aponta para supabase.co — sessão não gerada`);
    return false;
  }

  const resposta = await fetch(`${url.replace(/\/$/, '')}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: chave, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: credencial.email, password: credencial.senha }),
  });

  const corpo = (await resposta.json().catch(() => ({}))) as RespostaAuth;
  if (!resposta.ok || !corpo.access_token || !corpo.refresh_token) {
    const motivo = corpo.error_description ?? corpo.error ?? `HTTP ${resposta.status}`;
    console.warn(`[e2e] ${papel}: login falhou (${motivo}) — sessão não gerada`);
    return false;
  }

  const sessao = {
    access_token: corpo.access_token,
    token_type: corpo.token_type ?? 'bearer',
    expires_in: corpo.expires_in ?? 3600,
    expires_at: Math.floor(Date.now() / 1000) + (corpo.expires_in ?? 3600),
    refresh_token: corpo.refresh_token,
    user: corpo.user,
  };

  const caminho = estadoDe(papel);
  mkdirSync(dirname(caminho), { recursive: true });
  writeFileSync(
    caminho,
    JSON.stringify(
      {
        cookies: [],
        origins: [
          {
            // Mesma origem que o `use.baseURL` em todos os projetos (desktop e mobile).
            origin: BASE_URL,
            localStorage: [{ name: `sb-${ref}-auth-token`, value: JSON.stringify(sessao) }],
          },
        ],
      },
      null,
      2,
    ),
  );
  console.warn(`[e2e] ${papel}: sessão gerada`);
  return true;
}

export default async function globalSetup(): Promise<void> {
  const gerados: PapelE2E[] = [];
  for (const papel of PAPEIS_E2E) {
    if (await criarEstado(papel)) gerados.push(papel);
  }
  if (gerados.length === 0) {
    console.warn('[e2e] nenhuma sessão por papel gerada — specs autenticados ficam pulados');
  }
}
