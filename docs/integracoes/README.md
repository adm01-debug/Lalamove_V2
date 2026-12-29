# Integrações Lalamove × n8n (Bitrix24 desligado)

Referência de arquitetura das integrações que hoje vivem nas edge functions
(`supabase/functions/`), nos workflows n8n (`n8n/workflows/`) e no coletor da
UAPI (`scripts/uapi-collector/`).

## Por que esta pasta existe

A raiz do repositório tinha, até a etapa 057 do plano de QA, um conjunto de
entregáveis de sessões de análise: relatório de pedidos, documentação gerada em
HTML/DOCX/PDF e o guia de instalação do gerenciador de token. Nada disso era
lido por código, mas carregava **dado de negócio** (faturamento, ticket médio,
volume de pedidos) e **identificação da conta e da pessoa responsável** — mapa
grátis para quem quisesse atacar, e informação comercial que não precisa
acompanhar o código.

O conteúdo útil foi resumido aqui, sem os números e sem os nomes.

## Componentes

| Componente | Onde está | Observação |
| --- | --- | --- |
| Edge functions (V3, UAPI, webhooks, alertas) | `supabase/functions/` | ver `docs/qa/` e `CLAUDE.md` |
| Workflows n8n (bootstrap, cotação, pedido, rastreamento, POD) | `n8n/workflows/` | ver `n8n/README.md` |
| Coletor da UAPI (carteira, extrato, cupons, frota) | `scripts/uapi-collector/` | roda por tarefa agendada |
| Assinatura HMAC do webhook usada pelo n8n | `supabase/functions/lalamove-webhook/security.ts` | o script Python antigo foi removido; a referência viva é a edge (`_shared/security.ts` não existe — item 883) |
| Mensageria ao motorista (Zapp Web V2 + SMS) | `supabase/functions/_shared/messaging/`, `zapp-callback`, `sms-callback` | fronteira dos dois repositórios em `docs/integracoes/zapp-lalamove.md` |
| OpenAPI das Edge Functions | `docs/integracoes/openapi-edges.yaml` | gerado do `CONTRACT_REGISTRY` por `scripts/contratos/gerar-openapi.ts`; ver `docs/API_CONTRACTS.md` |

## Regra

Entregável de análise (relatório, export, planilha, PDF) **não** entra na raiz
do repositório. Se tiver valor permanente, vai para `docs/` **sem** dado de
negócio nem identificação de conta/pessoa.
