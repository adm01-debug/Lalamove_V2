# Revisão de segurança da mensageria (etapa 143)

Checklist da etapa 143 do `PLANO_MENSAGERIA_MOTORISTAS_ZAPP_SMS_150_ETAPAS.md`:
HMAC nos dois sentidos, rotação de chave, MFA nas telas e nenhum segredo em `VITE_*`.

Legenda: **✅ conferido no código** (com arquivo:linha) · **⏳ depende do dono ou de ambiente
com segredo real** · **⚠️ risco aceito, registrado** (não é regressão desta entrega).

## 1. HMAC na entrada (quem chama o Lalamove)

| Caminho | Estado | Evidência |
| --- | --- | --- |
| Webhook da Lalamove → nós | ✅ fail-closed, comparação em tempo constante, HMAC v2 e v3 | `supabase/functions/lalamove-webhook/security.ts:8` (`timingSafeEqual`), `:33-38` (HMAC-SHA256 sobre o corpo cru), `:63-97` (v3 `key:ts:assinatura`); rejeição em `index.ts:274-286` |
| Callback do Zapp → nós | ✅ `X-Zapp-Signature: t=<ts>,v1=<hmac>` sobre `${t}.${corpoCru}`, janela anti-replay de 5 min, fail-closed sem `ZAPP_CALLBACK_SECRET` | `supabase/functions/zapp-callback/security.ts:11` (`REPLAY_WINDOW_SECONDS = 5 * 60`), `:19-23` (`timingSafeEqual`), `:29-40` (parser), `index.ts:36-50` (401 sem segredo) |
| Callback de SMS → nós | ✅ segredo compartilhado em tempo constante — Comtele e Zenvia **não** assinam o corpo, e isso está declarado no topo da edge | `supabase/functions/sms-callback/index.ts:9` (nota), `:34` (reusa `timingSafeEqual`), `:62` (`segredoDoHeader` vs secret) |

O corpo é sempre o texto literal da requisição — reasserializar o JSON quebraria a assinatura
(`zapp-callback/security.ts:8-9`). Um callback não autenticado escreve no ledger, por isso a
validação é fail-closed: sem segredo a edge fica fora do ar em vez de aceitar qualquer coisa.

## 2. HMAC na saída (nós chamando a Lalamove)

✅ Cada tentativa é reassinada com timestamp fresco, porque a Lalamove rejeita HMAC vencido —
`supabase/functions/lalamove-api/index.ts:209`, assinatura em
`supabase/functions/_shared/lalamove/signature.ts:24` (HMAC-SHA256 hex minúsculo, corpo vazio em
GET/DELETE). Para o Zapp a saída usa `Authorization: Bearer` (`_shared/channels/zapp.ts`).

## 3. Rotação de chave

⏳ Procedimento documentado; **execução real não feita** (exige secret de produção e um envio de
teste): `docs/agentes/mensageria.md:69-70` — rotacionar `SMS_PROVIDER_API_KEY` / `ZAPP_API_KEY`
no provedor, atualizar o secret e redeployar `send-notification`, depois mandar mensagem de teste
por Admin > Mensageria.

Trocar o segredo não derruba nada: as edges leem `Deno.env.get(...)` a cada invocação
(`zapp-callback/index.ts:36`, `sms-callback/index.ts:62`), não guardam em módulo.

## 4. MFA nas telas

✅ `ProtectedRoute` exige MFA **por padrão** (`src/components/auth/ProtectedRoute.tsx:24`,
`requireMFA = true`) e trata falha de verificação, cadastro pendente e verificação pendente
(`:119`, `:140`, `:173`). A tela de mensageria é admin + MFA:
`src/App.tsx:203` (`/settings/messaging` com `requiredRole="admin" requireMFA`). Telas de
segurança (`/security`, `/roles`, `/permissions`, `/ip-whitelist`, `/rate-limiting`,
`/geo-blocking`, `/password-reset-approvals`) seguem o mesmo padrão (`App.tsx:161-167`).

## 5. Nenhum segredo em `VITE_*`

✅ O cliente Supabase usa só URL e chave publicável —
`src/integrations/supabase/client.ts:6-7`. Todos os segredos de mensageria são lidos nas edges
(`Deno.env.get`), nunca no bundle.

Prova executada nesta revisão: `npm run build` (verde) seguido de
`node scripts/ci/check-bundle-secrets.mjs` → **"nenhum JWT service_role no bundle (175 arquivo(s)
.js/.mjs/.cjs varrido(s)) e .env.production so com chave anon"**.

## 6. Superfície de banco (conferida em Postgres real)

Policies das tabelas desta entrega, lidas de `pg_policies` com as 261 migrations aplicadas:

| Tabela | Leitura | Escrita |
| --- | --- | --- |
| `notification_messages` | `operator`, `manager`, `admin` | só `service_role` |
| `messaging_settings` | `operator`, `manager`, `admin` | `admin`; `service_role` gerencia |
| `bitrix24_activities` | `admin`, `manager` | INSERT/UPDATE `admin`+`manager`; DELETE só `admin` |

⚠️ `bitrix24_activities` é escrita pelo front para `manager`/`admin` (policy herdada). A atividade
da etapa 118 é gravada **só** pela edge com `service_role`; se no futuro o front deixar de escrever
nessa tabela, a policy de INSERT pode cair para `admin`.

## 7. O que ainda não está provado por execução

- Rotação de chave de verdade (item 3) — precisa de secret e envio real.
- `security` do CI verde **nesta** PR: o Actions da conta está sem runner (tudo em `queued`), então
  o job não rodou. A guarda de segredo no bundle foi rodada localmente (item 5).